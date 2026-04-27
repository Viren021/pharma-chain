// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract PharmaChain {
    address public owner; 
    
    mapping(address => bool) public isManufacturer;
    mapping(address => bool) public isDistributor;
    mapping(address => bool) public isPharmacist;

    modifier onlyOwner() {
        require(msg.sender == owner, "Only Admin can call this");
        _;
    }
    
    modifier onlyManufacturer() {
        require(isManufacturer[msg.sender], "Only Manufacturer can call this");
        _;
    }

    modifier onlyDistributor() {
        require(isDistributor[msg.sender], "Only Distributor can call this");
        _;
    }

    enum State { 
        Manufactured, 
        ShippedByManufacturer, 
        ReceivedByDistributor, 
        ShippedByDistributor, 
        ReceivedByPharmacist, 
        Sold 
    }

    struct Medicine {
        uint256 id;
        string name;
        string ipfsHash;
        address currentOwner;
        address manufacturer;
        address distributor;
        address pharmacist;
        State state;
    }

    mapping(uint256 => Medicine) public medicines;
    uint256 public medicineCount; 

    event MedicineAdded(uint256 id, string name, string ipfsHash, address manufacturer);
    event StateChanged(uint256 id, State newState, address currentOwner);

    constructor() {
        owner = msg.sender; 
        
        // ✅ THE FIX: Automatically give the deployer the roles needed to test the app!
        isManufacturer[msg.sender] = true;
        isDistributor[msg.sender] = true;
    }

    function addManufacturer(address _account) public onlyOwner {
        isManufacturer[_account] = true;
    }
    
    function addDistributor(address _account) public onlyOwner {
        isDistributor[_account] = true;
    }
    
    function addPharmacist(address _account) public onlyOwner {
        isPharmacist[_account] = true;
    }

    function addMedicine(string memory _name, string memory _ipfsHash) public onlyManufacturer {
        medicineCount++;
        medicines[medicineCount] = Medicine({
            id: medicineCount,
            name: _name,
            ipfsHash: _ipfsHash,
            currentOwner: msg.sender,
            manufacturer: msg.sender,
            distributor: address(0), 
            pharmacist: address(0),  
            state: State.Manufactured
        });
        
        emit MedicineAdded(medicineCount, _name, _ipfsHash, msg.sender);
    }

    function shipToDistributor(uint256 _id, address _distributorAddress) public onlyManufacturer {
        require(medicines[_id].state == State.Manufactured, "Medicine must be in Manufactured state");
        require(medicines[_id].currentOwner == msg.sender, "You do not own this medicine");
        
        medicines[_id].distributor = _distributorAddress;
        medicines[_id].state = State.ShippedByManufacturer;
        emit StateChanged(_id, State.ShippedByManufacturer, msg.sender);
    }

    function receiveByDistributor(uint256 _id) public onlyDistributor {
        require(medicines[_id].state == State.ShippedByManufacturer, "Medicine not shipped yet");
        require(medicines[_id].distributor == msg.sender, "You are not the assigned distributor");
        
        medicines[_id].currentOwner = msg.sender;
        medicines[_id].state = State.ReceivedByDistributor;
        
        emit StateChanged(_id, State.ReceivedByDistributor, msg.sender);
    }

    function getMedicineDetails(uint256 _id) public view returns (
        uint256 id, string memory name, string memory ipfsHash, address currentOwner, 
        address manufacturer, address distributor, address pharmacist, State state
    ) {
        Medicine memory med = medicines[_id];
        return (med.id, med.name, med.ipfsHash, med.currentOwner, med.manufacturer, med.distributor, med.pharmacist, med.state);
    }
}