const hre = require("hardhat");

async function main() {
  console.log("Preparing deployment...");

  // --- NEW DIAGNOSTIC CHECK ---
  // Get the wallet Hardhat is building from your .env Private Key
  const [deployer] = await hre.ethers.getSigners();
  
  console.log("====================================");
  console.log("Hardhat is using Wallet Address:", deployer.address);
  
  // Check the balance that Alchemy/Hardhat actually sees on Sepolia
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Wallet Balance (in Wei):", balance.toString());
  console.log("====================================");
  // ----------------------------

  // 1. Get the compiled contract factory
  const PharmaChain = await hre.ethers.getContractFactory("PharmaChain");
  
  // 2. Trigger the deployment transaction
  const pharmaChain = await PharmaChain.deploy();
  
  // 3. Wait for the blockchain to confirm the deployment
  await pharmaChain.waitForDeployment();

  // 4. Log the address where the contract now lives
  console.log(`PharmaChain deployed successfully to address: ${pharmaChain.target}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});