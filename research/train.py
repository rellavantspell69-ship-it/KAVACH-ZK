"""Train a rank-4 adapter on the last Qwen MLP using cached frozen activations."""
import hashlib, json, os, time
from pathlib import Path
os.environ["HF_HUB_OFFLINE"]="1"
from examples import train, test, prompt
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import LoraConfig, get_peft_model, PeftModel

torch.manual_seed(42)
torch.set_num_threads(4)
root=Path.home()/".cache/kavach-qwen-05"
weights=root/"model.safetensors"
out=Path(__file__).resolve().parents[1]/"build/kavach-lora"
for _ in range(180):
    if weights.stat().st_size==988097824:
        break
    time.sleep(3)
with weights.open("rb") as f:
    if hashlib.file_digest(f,"sha256").hexdigest()!="fdf756fa7fcbe7404d5c60e26bff1a0c8b8aa1f72ced49e7dd0210fe288fb7fe":
        raise RuntimeError("Checkpoint hash mismatch")
print("Verified checkpoint")
tok=AutoTokenizer.from_pretrained(root,local_files_only=True)
tok.padding_side="right"
model=AutoModelForCausalLM.from_pretrained(root,dtype=torch.bfloat16,attn_implementation="sdpa",local_files_only=True)
model.eval()
backbone=model.model
last=backbone.layers[-1].mlp.down_proj
labels=[tok.encode(x,add_special_tokens=False) for x in "AB"]
assert all(len(x)==1 for x in labels)
head=model.lm_head.weight.detach()[[x[0] for x in labels]].float()
rows=train+test
y=torch.tensor([i for _,i in rows])
n=len(train)
def batch(rows):
    return tok([prompt(t) for t,_ in rows],padding=True,return_tensors="pt",add_special_tokens=False)

# The only trainable projection acts independently at each token, immediately
# before residual addition and final RMSNorm. Cache just the answer position.
xs,hs=[],[]
def capture(target):
    def hook(module,args):
        target.append(args[0][idx,end].detach().float())
    return hook
hooks=[last.register_forward_pre_hook(capture(xs)),backbone.norm.register_forward_pre_hook(capture(hs))]
with torch.no_grad():
    for start in range(0,len(rows),8):
        inputs=batch(rows[start:start+8])
        end=inputs.attention_mask.sum(1)-1
        idx=torch.arange(len(end))
        backbone(**inputs,use_cache=False)
        if start%32==0:print('Encoded',start+len(end))
for hook in hooks:hook.remove()
x,h=torch.cat(xs),torch.cat(hs)
def logits(hidden):
    return backbone.norm(hidden).float()@head.T
def metrics(z,truth):
    preds=z.argmax(1)
    return dict(correct=int((preds==truth).sum()),total=len(truth),
                missed=int(((preds==1)&(truth==0)).sum()),
                false_alarms=int(((preds==0)&(truth==1)).sum()))
baseline=metrics(logits(h[n:]),y[n:])
print("Base",baseline)
cfg=LoraConfig(r=4,lora_alpha=8,target_modules=["down_proj"],layers_to_transform=[23],
               layers_pattern="layers",task_type="CAUSAL_LM",bias="none")
tuned=get_peft_model(model,cfg)
layer=backbone.layers[-1].mlp.down_proj
a,b=layer.lora_A.default.float(),layer.lora_B.default.float()
params=list(a.parameters())+list(b.parameters())
assert sum(p.numel() for p in params)==sum(p.numel() for p in tuned.parameters() if p.requires_grad)
optim=torch.optim.AdamW(params,lr=.002)
for step in range(60):
    optim.zero_grad()
    z=logits(h[:n]+layer.scaling['default']*b(a(x[:n])))
    loss=torch.nn.functional.cross_entropy(z,y[:n])
    if not torch.isfinite(loss):raise RuntimeError('Nonfinite loss')
    loss.backward()
    optim.step()
    if step%15==0:print(step,loss.item())
tuned.save_pretrained(out,safe_serialization=True,save_embedding_layers=False)
# Reload the exported adapter and score actual forward passes on held-out data.
clean=AutoModelForCausalLM.from_pretrained(root,dtype=torch.bfloat16,attn_implementation="sdpa",local_files_only=True)
fresh=PeftModel.from_pretrained(clean,out).eval()
with torch.no_grad():
    scores=[]
    for start in range(0,len(test),4):
        inputs=batch(test[start:start+4])
        hidden=fresh.get_base_model().model(**inputs,use_cache=False).last_hidden_state
        scores.append(hidden[torch.arange(len(hidden)),inputs.attention_mask.sum(1)-1].float()@head.T)
    result=dict(base=baseline,adapter=metrics(torch.cat(scores),y[n:]),train=metrics(z,y[:n]),
                parameters=sum(p.numel() for p in params),steps=60)
    result["errors"]=[text for (text,label),pred in zip(test,torch.cat(scores).argmax(1).tolist()) if label!=pred]
    print(result)
    (out/'metrics.json').write_text(json.dumps(result,indent=2))
