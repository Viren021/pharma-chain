require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config(); // This line tells Hardhat to read your .env file!

const SEPOLIA_URL = process.env.SEPOLIA_URL;
const PRIVATE_KEY = process.env.PRIVATE_KEY;

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: "0.8.19", // Make sure this matches your PharmaChain.sol version!
  networks: {
    sepolia: {
      url: SEPOLIA_URL,
      accounts: [PRIVATE_KEY],
    },
  },
};