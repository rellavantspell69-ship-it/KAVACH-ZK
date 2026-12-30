// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "../src/Reports.sol";

contract ReportsTest {
    Reports registry = new Reports(
        5299619240641551281634865583518297030282874472190772894086521144482721001553,
        16950150798460657717958625567821834550301663161624707787222815936182638968203
    );
    function testContext() public view {
        require(registry.contextFor(address(1)) != registry.contextFor(address(2)));
    }
    function testEmptyProofRejected() public {
        uint256[2] memory a;
        uint256[2][2] memory b;
        uint256[6] memory signals;
        signals[2] = registry.issuerX();
        signals[3] = registry.issuerY();
        signals[5] = registry.contextFor(address(this));
        try registry.report(a,b,a,signals) { revert(); }
        catch(bytes memory reason) { require(keccak256(reason) == keccak256(abi.encodeWithSelector(Reports.InvalidProof.selector))); }
        require(!registry.used(0));
    }
}

