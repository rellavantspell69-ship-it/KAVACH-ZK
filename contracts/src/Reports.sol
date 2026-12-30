// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import "./Groth16Verifier.sol";

contract Reports is Groth16Verifier {
    uint256 private constant FIELD = 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    uint256 public immutable issuerX;
    uint256 public immutable issuerY;
    mapping(uint256 => bool) public used;
    error UnknownIssuer();
    error WrongContext();
    error Duplicate();
    error InvalidProof();
    event Allegation(uint256 indexed subject, uint256 indexed nullifier);

    // Deployment trusts one prevalidated synthetic bank public key.
    constructor(uint256 x, uint256 y) {
        require(x != 0 && x < FIELD && y < FIELD);
        issuerX = x;
        issuerY = y;
    }

    function contextFor(address sender) public view returns (uint256) {
        return uint256(keccak256(abi.encode(block.chainid, address(this), sender))) % FIELD;
    }

    function report(uint256[2] calldata a, uint256[2][2] calldata b,
                    uint256[2] calldata c, uint256[6] calldata signals) external {
        if (signals[2] != issuerX || signals[3] != issuerY) revert UnknownIssuer();
        if (signals[5] != contextFor(msg.sender)) revert WrongContext();
        if (used[signals[0]]) revert Duplicate();
        if (!this.verifyProof(a,b,c,signals)) revert InvalidProof();
        used[signals[0]] = true;
        emit Allegation(signals[4],signals[0]);
    }
}
