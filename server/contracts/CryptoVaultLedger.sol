// SPDX-License-Identifier: MIT
pragma solidity ^0.9.0;

contract CryptoVaultLedger {
    struct FileRecord {
        bytes32 sha256Hash;
        address recordedBy;
        uint256 timestamp;
        bool exists;
    }

    mapping(string => FileRecord) private records;

    event FileRecorded(
        string indexed fileIdKey,
        string fileId,
        bytes32 sha256Hash,
        address indexed recordedBy,
        uint256 timestamp
    );

    function recordFile(string calldata fileId, bytes32 sha256Hash) external {
        require(bytes(fileId).length > 0, "fileId required");
        require(sha256Hash != bytes32(0), "sha256Hash required");
        require(!records[fileId].exists, "File already recorded");

        records[fileId] = FileRecord({
            sha256Hash: sha256Hash,
            recordedBy: msg.sender,
            timestamp: block.timestamp,
            exists: true
        });

        emit FileRecorded(fileId, fileId, sha256Hash, msg.sender, block.timestamp);
    }

    function getRecord(string calldata fileId)
        external
        view
        returns (bytes32 sha256Hash, address recordedBy, uint256 timestamp, bool exists)
    {
        FileRecord memory rec = records[fileId];
        return (rec.sha256Hash, rec.recordedBy, rec.timestamp, rec.exists);
    }

    function verifyFile(string calldata fileId, bytes32 sha256Hash)
        external
        view
        returns (bool matches, uint256 timestamp, address recordedBy)
    {
        FileRecord memory rec = records[fileId];
        if (!rec.exists) return (false, 0, address(0));
        return (rec.sha256Hash == sha256Hash, rec.timestamp, rec.recordedBy);
    }
}