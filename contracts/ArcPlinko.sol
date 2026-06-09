// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Plinko: drop a ball through 8 rows; lands in one of 9 buckets with multipliers. House-funded.
contract ArcPlinko {
    address public owner;
    uint256 public minBet = 1e17;
    uint256 public totalDrops;
    uint16[9] public multipliers = [550, 200, 110, 100, 50, 100, 110, 200, 550]; // x/100
    struct Drop { address player; uint256 bet; uint8 bucket; uint256 payout; uint8[8] path; uint256 at; }
    Drop[] public drops;
    mapping(address => uint256[]) public myDrops;
    event Dropped(uint256 indexed id, address player, uint8 bucket, uint256 payout);
    constructor() { owner = msg.sender; }
    receive() external payable {}
    function fundHouse() external payable {}
    function drop() external payable {
        require(msg.value >= minBet, "Below min");
        uint256 rng = uint256(keccak256(abi.encodePacked(block.timestamp, block.prevrandao, msg.sender, totalDrops)));
        uint8 bucket = 0; uint8[8] memory path;
        for (uint256 i=0;i<8;i++){ uint8 r = uint8((rng >> i) & 1); path[i]=r; bucket += r; }
        uint256 payout = msg.value * multipliers[bucket] / 100;
        if (payout > address(this).balance) payout = address(this).balance;
        uint256 id = drops.length;
        drops.push(Drop(msg.sender, msg.value, bucket, payout, path, block.timestamp));
        myDrops[msg.sender].push(id); totalDrops++;
        if (payout > 0) { (bool ok,) = payable(msg.sender).call{value: payout}(""); require(ok,"f"); }
        emit Dropped(id, msg.sender, bucket, payout);
    }
    function getMultipliers() external view returns (uint16[9] memory) { return multipliers; }
    function getDrop(uint256 id) external view returns (Drop memory) { return drops[id]; }
    function getMyDrops(address u) external view returns (uint256[] memory) { return myDrops[u]; }
    function houseBalance() external view returns (uint256) { return address(this).balance; }
}