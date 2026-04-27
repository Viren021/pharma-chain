const hre = require("hardhat");

async function main() {
  // 1. Your live contract address
  const CONTRACT_ADDRESS = "0xf810A81D6AB7227D5110ED8E605b2090F1CCD856"; 
  
  // 2. PASTE WALLET 2's ADDRESS HERE
  const WALLET_2_ADDRESS = "0x6e407369Eb6A2962750610CD643102141B8A0c6e";

  console.log("Connecting to PharmaChain...");
  const PharmaChain = await hre.ethers.getContractFactory("PharmaChain");
  const pharmaChain = PharmaChain.attach(CONTRACT_ADDRESS);

  console.log(`Granting Distributor role to ${WALLET_2_ADDRESS}...`);
  
  // 3. Call the onlyOwner function to add the distributor
  const tx = await pharmaChain.addDistributor(WALLET_2_ADDRESS);
  await tx.wait();

  console.log("✅ Success! Wallet 2 is now an official Distributor!");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});