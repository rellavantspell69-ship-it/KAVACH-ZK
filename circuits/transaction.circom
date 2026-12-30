pragma circom 2.1.6;
include "lib/credential.circom";

template Transaction() {
    signal input ax;
    signal input ay;
    signal input subject;
    signal input context;
    signal input ref;
    signal input amount;
    signal input rx;
    signal input ry;
    signal input s;
    signal output nullifier;
    signal output binding;

    component credential = Credential();
    credential.ax <== ax;
    credential.ay <== ay;
    credential.subject <== subject;
    credential.ref <== ref;
    credential.amount <== amount;
    credential.rx <== rx;
    credential.ry <== ry;
    credential.s <== s;

    // Stable across submitters and re-signatures.
    component tag = Poseidon(4);
    tag.inputs[0] <== 102;
    tag.inputs[1] <== ax;
    tag.inputs[2] <== ay;
    tag.inputs[3] <== ref;
    nullifier <== tag.out;

    component scope = Poseidon(3);
    scope.inputs[0] <== 103;
    scope.inputs[1] <== ref;
    scope.inputs[2] <== context;
    binding <== scope.out;
}

component main {public [ax, ay, subject, context]} = Transaction();
