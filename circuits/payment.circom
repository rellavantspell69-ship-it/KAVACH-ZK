pragma circom 2.1.6;
include "lib/credential.circom";

template Payment() {
    signal input root;
    signal input context;
    signal input ax;
    signal input ay;
    signal input issuer;
    signal input path[2];
    signal input side[2];
    signal input sender;
    signal input recipient;
    signal input holder;
    signal input tx;
    signal input timestamp;
    signal input amount;
    signal input rx;
    signal input ry;
    signal input s;
    signal output nullifier;
    signal output subject;
    signal output binding;

    component accountA = Num2Bits(184);
    component accountB = Num2Bits(184);
    component timeBits = Num2Bits(48);
    component txBits = Num2Bits(128);
    component secretBits = Num2Bits(248);
    component zero = IsZero();
    accountA.in <== sender;
    accountB.in <== recipient;
    timeBits.in <== timestamp;
    txBits.in <== tx;
    secretBits.in <== holder;
    zero.in <== amount;
    zero.out === 0;

    component leaf = Poseidon(4);
    leaf.inputs[0] <== 204;
    leaf.inputs[1] <== issuer;
    leaf.inputs[2] <== ax;
    leaf.inputs[3] <== ay;
    component branch[2];
    signal node[3];
    signal left[2];
    node[0] <== leaf.out;
    for (var i=0;i<2;i++) {
        side[i]*(1-side[i]) === 0;
        left[i] <== node[i]+side[i]*(path[i]-node[i]);
        branch[i] = Poseidon(2);
        branch[i].inputs[0] <== left[i];
        branch[i].inputs[1] <== node[i]+path[i]-left[i];
        node[i+1] <== branch[i].out;
    }
    root === node[2];

    component from = Poseidon(2);
    component dest = Poseidon(2);
    component owner = Poseidon(2);
    from.inputs[0] <== 201;
    from.inputs[1] <== sender;
    dest.inputs[0] <== 201;
    dest.inputs[1] <== recipient;
    subject <== dest.out;
    owner.inputs[0] <== 202;
    owner.inputs[1] <== holder;

    component reference = Poseidon(8);
    reference.inputs[0] <== 203;
    reference.inputs[1] <== 2;
    reference.inputs[2] <== issuer;
    reference.inputs[3] <== tx;
    reference.inputs[4] <== from.out;
    reference.inputs[5] <== timestamp;
    reference.inputs[6] <== 1;
    reference.inputs[7] <== owner.out;
    component credential = Credential();
    credential.ax <== ax;
    credential.ay <== ay;
    credential.ref <== reference.out;
    credential.subject <== subject;
    credential.amount <== amount;
    credential.rx <== rx;
    credential.ry <== ry;
    credential.s <== s;

    component tag = Poseidon(3);
    tag.inputs[0] <== 205;
    tag.inputs[1] <== issuer;
    tag.inputs[2] <== tx;
    nullifier <== tag.out;
    component scope = Poseidon(3);
    scope.inputs[0] <== 206;
    scope.inputs[1] <== reference.out;
    scope.inputs[2] <== context;
    binding <== scope.out;
}
component main {public [root, context]} = Payment();
