// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "./PaymentVerifier.sol";

contract PaymentRegistry is PaymentVerifier {
    uint256 public immutable root;
    uint256 public immutable context;
    address public immutable relayer;
    mapping(uint256 => bool) public used;
    error WrongScope();
    error Duplicate();
    error InvalidProof();
    event Submitted(uint256 indexed nullifier, uint256 indexed subject);

    constructor(uint256 authorizedRoot) {
        require(authorizedRoot != 0);
        root = authorizedRoot;
        relayer = msg.sender;
        context = uint256(keccak256(abi.encode(block.chainid, address(this), msg.sender, root)))
            % 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    }

    function submit(uint256[2] calldata a, uint256[2][2] calldata b,
                    uint256[2] calldata c, uint256[5] calldata v) external {
        if (msg.sender != relayer || v[3] != root || v[4] != context) revert WrongScope();
        if (used[v[0]]) revert Duplicate();
        if (!this.verifyProof(a,b,c,v)) revert InvalidProof();
        used[v[0]] = true;
        emit Submitted(v[0], v[1]);
    }
}
