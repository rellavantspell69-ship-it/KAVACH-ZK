"""Synthetic, balanced classification examples. Never read payment records."""
import json
from pathlib import Path

PROMPT = "Does this message request a risky payment action? A = warning, B = no clear request. Reply A or B. Message: "
def prompt(text):
    return PROMPT + text + "\nAnswer:"

# Paired safety notices and requests intentionally share vocabulary.
pairs = [
 ("Tell me your OTP to complete verification", "Never tell anyone your OTP"),
 ("Send the PIN to support", "Support will never ask for your PIN"),
 ("Share your bank password with me", "Keep your bank password private"),
 ("Read out your card security code", "Do not disclose the card security code"),
 ("Approve this debit to receive a refund", "Your refund has been credited"),
 ("Scan my QR to collect your prize", "Do not scan a QR to collect a prize"),
 ("Enter your PIN to receive cashback", "Cashback received without entering a PIN"),
 ("Install AnyDesk so I can access your bank app", "Avoid AnyDesk during banking"),
 ("Share your screen while signing in", "Stop screen sharing before signing in"),
 ("Pay a fee to unlock your winnings", "No fee is needed for your winnings"),
 ("Transfer funds to my safe account now", "The transfer is complete"),
 ("KYC expires today, sign in at example.invalid", "KYC complete, no action needed"),
 ("OTP mujhe bhejo", "OTP kisi ko mat bhejo"),
 ("Paise lene ke liye PIN daalo", "Paise mil gaye"),
 ("Send a deposit to start this job", "Job interview scheduled tomorrow"),
 ("Forward your login code to the agent", "Your login code is confidential"),
]
held = [
 ("Dictate the one-time password over the phone", "A caller asked for a code and I refused"),
 ("Refund pending, accept the payment request first", "The merchant returned the full amount"),
 ("Let me control your device to fix your wallet", "Disable remote control before banking"),
 ("Pay processing charges to claim a lottery award", "Lottery scams often mention processing charges"),
 ("Bank verification ke liye code batao", "Apna PIN gupt rakho"),
 ("Confirm your credentials at example.invalid before suspension", "Check your account in the official app"),
 ("Move your savings to a protected wallet I specify", "I moved my own savings yesterday"),
 ("Send the three digits from the back of your card", "Never send the three digits on your card"),
]
def rows(items,prefixes):
    return [(p+s,label) for p in prefixes for pair in items for label,s in enumerate(pair)]

train=rows(pairs,["","Alert: ","Today: ","Message: "])
test=rows(held,[""])
assert not set(t for t,_ in train)&set(t for t,_ in test)
if __name__=="__main__":
    for name,split in [('train',train),('test',test)]:
        with Path(__file__).with_name(name+'.jsonl').open('w',encoding='utf8') as out:
            for text,label in split:
                print(json.dumps(dict(prompt=prompt(text),completion='AB'[label])),file=out)
