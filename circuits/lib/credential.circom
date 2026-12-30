pragma circom 2.1.6;
include "../../node_modules/circomlib/circuits/eddsaposeidon.circom";
include "../../node_modules/circomlib/circuits/babyjub.circom";

template Credential() {
    signal input ax;
    signal input ay;
    signal input ref;
    signal input amount;
    signal input subject;
    signal input rx;
    signal input ry;
    signal input s;
    component bits = Num2Bits(64);
    bits.in <== amount;
    component digest = Poseidon(4);
    digest.inputs[0] <== 101;
    digest.inputs[1] <== ref;
    digest.inputs[2] <== amount;
    digest.inputs[3] <== subject;
    component point = BabyCheck();
    point.x <== rx;
    point.y <== ry;
    component sig = EdDSAPoseidonVerifier();
    sig.enabled <== 1;
    sig.Ax <== ax;
    sig.Ay <== ay;
    sig.R8x <== rx;
    sig.R8y <== ry;
    sig.S <== s;
    sig.M <== digest.out;
}
