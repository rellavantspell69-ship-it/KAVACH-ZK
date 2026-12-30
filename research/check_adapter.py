"""Offline Qwen comparison. Only synthetic fixtures, no server or user inputs."""
import json,os,time
from pathlib import Path
os.environ['HF_HUB_OFFLINE']='1'
from examples import prompt
import torch
from transformers import AutoTokenizer,AutoModelForCausalLM
from peft import PeftModel

torch.set_num_threads(4)
base=Path.home()/'.cache/kavach-qwen-05'
folder=Path(__file__).resolve().parents[1]/'build/classifier'
rows=[json.loads(line) for line in (folder/'test.jsonl').read_text(encoding='utf8').splitlines()]
assert len(rows)==1000
# Each family starts with two unmodified messages followed by 49 paired variations.
samples=[rows[i+j] for i in range(0,len(rows),100) for j in range(2)]
tok=AutoTokenizer.from_pretrained(base,local_files_only=True)
tok.padding_side='right'
model=AutoModelForCausalLM.from_pretrained(base,dtype=torch.bfloat16,attn_implementation='sdpa',local_files_only=True)
tuned=PeftModel.from_pretrained(model,Path(__file__).parent/'adapter',local_files_only=True).eval()
head=model.lm_head.weight.detach()[[tok.encode(x,add_special_tokens=False)[0] for x in 'AB']].float()
def classify(text):
    inputs=tok(prompt(text),return_tensors='pt',add_special_tokens=False)
    hidden=tuned.get_base_model().model(**inputs,use_cache=False).last_hidden_state
    return int((hidden[0,-1].float()@head.T).argmax())==0

with torch.no_grad():
    result=[]
    for sample in samples:
        start=time.perf_counter()
        flag=classify(sample['text'])
        result.append(dict(**sample,flag=flag,ms=round((time.perf_counter()-start)*1000)))
    (folder/'qwen.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
    print('Correct',sum(r['risk']==r['flag'] for r in result),'of',len(result),
          'missed',sum(r['risk'] and not r['flag'] for r in result),
          'false alarms',sum(not r['risk'] and r['flag'] for r in result),
          'median ms',sorted(r['ms'] for r in result)[10])
