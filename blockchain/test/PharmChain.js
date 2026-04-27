const { expect } = require("chai");
const hre = require("hardhat");

describe("PharmaChain Contract", function () {
  it("Should set the deployer as the Admin/Owner", async function () {
    // Get the default test accounts provided by Hardhat
    const [owner] = await hre.ethers.getSigners();
    
    // Deploy the contract locally for this test
    const PharmaChain = await hre.ethers.getContractFactory("PharmaChain");
    const pharmaChain = await PharmaChain.deploy();
    await pharmaChain.waitForDeployment();

    // Check if the owner variable in the contract matches our test account
    expect(await pharmaChain.owner()).to.equal(owner.address);
  });
});