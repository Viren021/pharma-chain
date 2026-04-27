import { useState, useEffect } from 'react';
import { BrowserProvider, Contract } from 'ethers';
import { QRCodeSVG } from 'qrcode.react';
import axios from 'axios';
import abiData from './PharmaChain.json';

// THE FINAL LOCKED CONTRACT ADDRESS (Factory B)
const CONTRACT_ADDRESS = "0xf810A81D6AB7227D5110ED8E605b2090F1CCD856";
const PINATA_JWT = process.env.REACT_APP_PINATA_JWT;

function App() {
  const [account, setAccount] = useState(null);
  const [contract, setContract] = useState(null);
  const [transactionStatus, setTransactionStatus] = useState("");
  const [loading, setLoading] = useState(false);

  // Manufacturer States
  const [medicineName, setMedicineName] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);

  // Shipping & Receiving States
  const [shipId, setShipId] = useState("");
  const [distributorAddress, setDistributorAddress] = useState("");
  const [receiveId, setReceiveId] = useState("");

  // Tracking States
  const [searchId, setSearchId] = useState("");
  const [medicineData, setMedicineData] = useState(null);
  const [searchError, setSearchError] = useState("");

  // --- AUTO-CONNECT & LISTENER LOGIC ---
  useEffect(() => {
    // We wrap this in a tiny timeout to give MetaMask time to inject into the browser
    const initWallet = setTimeout(async () => {
      if (window.ethereum) {
        
        // 1. Only auto-connect if the user hasn't explicitly disconnected
        if (localStorage.getItem("isWalletConnected") === "true") {
          try {
            // Ask MetaMask for connected accounts silently
            const accounts = await window.ethereum.request({ method: 'eth_accounts' });
            
            if (accounts.length > 0) {
              setAccount(accounts[0]);
              const provider = new BrowserProvider(window.ethereum);
              const signer = await provider.getSigner();
              setContract(new Contract(CONTRACT_ADDRESS, abiData.abi, signer));
            } else {
              // If MetaMask returns 0 accounts (wallet is locked), wipe the memory
              localStorage.removeItem("isWalletConnected");
            }
          } catch (error) {
            console.error("Auto-connect failed:", error);
          }
        }

        // 2. Listen for Account Switching in MetaMask
        window.ethereum.on('accountsChanged', async (newAccounts) => {
          if (newAccounts.length > 0 && localStorage.getItem("isWalletConnected") === "true") {
            setAccount(newAccounts[0]); // Update UI instantly
            const provider = new BrowserProvider(window.ethereum);
            const signer = await provider.getSigner();
            setContract(new Contract(CONTRACT_ADDRESS, abiData.abi, signer));
          } else {
            // If the user locks their wallet or disconnects completely
            setAccount(null);
            setContract(null);
            localStorage.removeItem("isWalletConnected");
          }
        });
      }
    }, 100); // 100ms delay to fix the race condition

    // Cleanup the timeout if the component unmounts
    return () => clearTimeout(initWallet);
  }, []);

  // --- CONNECT WALLET FUNCTION ---
  const connectWallet = async () => {
    if (window.ethereum) {
      try {
        const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        setAccount(accounts[0]);
        const provider = new BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        setContract(new Contract(CONTRACT_ADDRESS, abiData.abi, signer));
        
        // Tell the browser to remember this connection!
        localStorage.setItem("isWalletConnected", "true");
      } catch (error) {
        console.error("Error connecting:", error);
      }
    } else {
      alert("Please install MetaMask!");
    }
  };

  // --- DISCONNECT WALLET FUNCTION ---
  const disconnectWallet = () => {
    // This makes the React app "forget" the wallet
    setAccount(null);
    setContract(null);
    setTransactionStatus("");
    
    // Wipe the memory so it doesn't auto-connect on refresh
    localStorage.removeItem("isWalletConnected");
  };

  const uploadToPinata = async () => {
    if (!selectedFile) return null;
    const formData = new FormData();
    formData.append('file', selectedFile);
    try {
      const response = await axios.post("https://api.pinata.cloud/pinning/pinFileToIPFS", formData, {
        headers: {
          'Content-Type': `multipart/form-data; boundary=${formData._boundary}`,
          'Authorization': `Bearer ${PINATA_JWT}`
        }
      });
      return response.data.IpfsHash;
    } catch (error) {
      console.error("Error uploading to Pinata:", error);
      setTransactionStatus("❌ Image upload failed.");
      return null;
    }
  };

  const handleAddMedicine = async (e) => {
    e.preventDefault();
    if (!contract) return;
    try {
      setLoading(true);
      setTransactionStatus("Uploading image to IPFS...");
      const ipfsHash = await uploadToPinata();
      
      setTransactionStatus("Please sign the transaction in MetaMask...");
      const tx = await contract.addMedicine(medicineName, ipfsHash || "No Image");
      await tx.wait();
      
      setTransactionStatus(`✅ Success! Medicine minted!`);
      setMedicineName(""); setSelectedFile(null);
      setLoading(false);
    } catch (error) {
      console.error(error);
      setTransactionStatus("❌ Transaction Failed.");
      setLoading(false);
    }
  };

  const handleSearch = async (e) => {
      e.preventDefault();
      if (!contract) return;
      setSearchError(""); setMedicineData(null);
      try {
        const data = await contract.getMedicineDetails(searchId);
        const states = ["Manufactured", "Shipped By Manufacturer", "Received By Distributor", "Shipped By Distributor", "Received By Pharmacist", "Sold"];
        setMedicineData({
          id: data[0].toString(),
          name: data[1],
          ipfsHash: data[2],
          currentOwner: data[3],
          distributor: data[5], // ✅ NEW: We pull the hidden assigned distributor
          status: states[Number(data[7])]
        });
      } catch (error) {
        setSearchError("❌ Medicine ID not found.");
      }
  };

  const handleShip = async (e) => {
    e.preventDefault();
    if (!contract) return;
    try {
      setLoading(true);
      const tx = await contract.shipToDistributor(shipId, distributorAddress);
      await tx.wait();
      setTransactionStatus(`✅ Medicine #${shipId} Shipped!`);
      setLoading(false);
    } catch (error) { 
      setTransactionStatus("❌ Shipping Failed."); 
      setLoading(false); 
    }
  };

  const handleReceive = async (e) => {
    e.preventDefault();
    if (!contract) return;
    try {
      setLoading(true);
      const tx = await contract.receiveByDistributor(receiveId);
      await tx.wait();
      setTransactionStatus(`✅ Medicine #${receiveId} Received!`);
      setLoading(false);
    } catch (error) { 
      setTransactionStatus("❌ Receive Failed."); 
      setLoading(false); 
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans selection:bg-indigo-100">
      
      {/* NAVBAR */}
      <nav className="bg-indigo-700 text-white p-4 shadow-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <span className="text-2xl">💊</span>
            <h1 className="text-2xl font-bold tracking-tight">PharmaChain</h1>
          </div>
          {!account ? (
            <button onClick={connectWallet} className="bg-white text-indigo-700 px-6 py-2 rounded-lg font-semibold hover:bg-slate-100 transition shadow-sm">
              Connect Wallet
            </button>
          ) : (
            <div className="flex items-center gap-3">
              {/* Wallet Address Display */}
              <div className="flex items-center gap-3 bg-indigo-800/50 px-4 py-2 rounded-lg border border-indigo-500/30">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
                <span className="text-sm font-mono tracking-wider">
                  {account.substring(0, 6)}...{account.substring(38)}
                </span>
              </div>
              
              {/* Disconnect Button */}
              <button onClick={disconnectWallet} className="bg-rose-500 hover:bg-rose-600 text-white px-4 py-2 rounded-lg font-bold text-sm transition shadow-sm border border-rose-600">
                Disconnect
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* MAIN CONTENT */}
      <div className="max-w-7xl mx-auto p-6 space-y-8 mt-4">
        
        {transactionStatus && (
          <div className="p-4 bg-indigo-50 text-indigo-800 rounded-xl border border-indigo-200 flex items-center justify-center gap-3 font-medium shadow-sm animate-fade-in-down">
             {transactionStatus.includes('❌') ? '⚠️' : '⚡'} {transactionStatus}
          </div>
        )}

        {!account ? (
          <div className="flex flex-col items-center justify-center py-32 px-4 text-center">
            <div className="w-24 h-24 bg-indigo-100 rounded-full flex items-center justify-center mb-6 shadow-inner">
              <span className="text-4xl">🔗</span>
            </div>
            <h2 className="text-4xl font-extrabold text-slate-800 tracking-tight">Decentralized Supply Chain</h2>
            <p className="text-lg text-slate-500 mt-4 max-w-2xl">
              Connect your Web3 wallet to mint, ship, and track pharmaceutical products across a tamper-proof ledger.
            </p>
          </div>
        ) : (
          <>
            {/* HERO SECTION: GLOBAL TRACKING */}
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200/60 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500"></div>
              
              <div className="flex flex-col md:flex-row gap-8 items-start">
                <div className="flex-1 w-full">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600"><span className="text-xl">🌍</span></div>
                    <h2 className="text-2xl font-bold text-slate-800">Global Explorer</h2>
                  </div>
                  
                  <form onSubmit={handleSearch} className="flex gap-3">
                    <div className="relative flex-1">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <span className="text-slate-400">#</span>
                      </div>
                      <input type="number" value={searchId} onChange={(e) => setSearchId(e.target.value)} 
                        className="w-full pl-8 p-4 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all text-lg" placeholder="Enter Batch ID to track..." required />
                    </div>
                    <button type="submit" className="bg-slate-800 text-white px-8 py-4 rounded-xl font-bold hover:bg-slate-700 transition shadow-sm">
                      Verify
                    </button>
                  </form>
                  {searchError && <p className="text-rose-500 mt-3 font-medium flex items-center gap-2"><span className="text-sm">⚠️</span> {searchError}</p>}
                </div>

                {/* Tracking Results Panel */}
                {medicineData && (
                  <div className="flex-1 w-full bg-slate-50 p-6 rounded-xl border border-slate-200 animate-fade-in flex gap-6 items-center">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-2xl font-extrabold text-slate-800">{medicineData.name}</h3>
                        <span className="bg-indigo-100 text-indigo-700 px-2.5 py-0.5 rounded-md text-xs font-bold font-mono">ID: {medicineData.id}</span>
                      </div>
                      <div className="space-y-3 mt-4">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          <p className="text-sm text-slate-600 font-medium">Status: <span className="text-slate-800 uppercase tracking-wide ml-1">{medicineData.status}</span></p>
                        </div>
                        <p className="text-sm text-slate-500">Owner: <span className="font-mono text-slate-700 bg-slate-200/50 px-2 py-1 rounded">{medicineData.currentOwner.substring(0,12)}...</span></p>
                        {medicineData.distributor !== "0x0000000000000000000000000000000000000000" && (
                          <p className="text-sm text-slate-500 mt-2">Assigned To: <span className="font-mono text-rose-700 bg-rose-100 px-2 py-1 rounded" title={medicineData.distributor}>{medicineData.distributor.substring(0,12)}...</span></p>
                        )}
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded-xl shadow-sm border border-slate-100 shrink-0">
                       <QRCodeSVG value={`ID:${medicineData.id}|NAME:${medicineData.name}|STAT:${medicineData.status}`} size={90} />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* LIFECYCLE SECTION */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
              
              {/* 1. Manufacturer */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/60 flex flex-col h-full">
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                  <div className="p-2 bg-blue-50 rounded-lg text-blue-600"><span className="text-xl">🏭</span></div>
                  <h2 className="text-lg font-bold text-slate-800">1. Mint & Manufacture</h2>
                </div>
                
                <form onSubmit={handleAddMedicine} className="flex-1 flex flex-col">
                  <div className="flex-1 space-y-5">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Product Name</label>
                      <input type="text" value={medicineName} onChange={(e) => setMedicineName(e.target.value)} 
                        className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all" placeholder="e.g. Amoxicillin 500mg" required />
                    </div>
                    
                    <div className="border-2 border-dashed border-slate-200 rounded-lg p-6 flex flex-col items-center justify-center hover:bg-slate-50 hover:border-blue-300 transition-colors cursor-pointer relative group h-32">
                      <input type="file" onChange={(e) => setSelectedFile(e.target.files[0])} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                      <span className="text-2xl mb-2 group-hover:scale-110 transition-transform">📸</span>
                      <p className="text-blue-600 font-medium text-sm">Upload IPFS Proof</p>
                      {selectedFile && <p className="text-xs text-slate-500 mt-2 truncate max-w-[200px] bg-white px-2 py-1 rounded shadow-sm">{selectedFile.name}</p>}
                    </div>
                  </div>

                  <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 mt-6 shrink-0">
                    Mint Product
                  </button>
                </form>
              </div>

              {/* 2. Logistics */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/60 flex flex-col h-full">
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                  <div className="p-2 bg-amber-50 rounded-lg text-amber-600"><span className="text-xl">🚚</span></div>
                  <h2 className="text-lg font-bold text-slate-800">2. Logistics & Transit</h2>
                </div>
                <form onSubmit={handleShip} className="flex-1 flex flex-col">
                  <div className="flex-1 space-y-5">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Batch ID</label>
                      <input type="number" value={shipId} onChange={(e) => setShipId(e.target.value)} 
                        className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-amber-500 outline-none transition-all" placeholder="e.g. 1" required />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Destination Wallet</label>
                      <input type="text" value={distributorAddress} onChange={(e) => setDistributorAddress(e.target.value)} 
                        className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-amber-500 outline-none transition-all font-mono text-sm" placeholder="0x..." required />
                    </div>
                  </div>
                  
                  <button type="submit" disabled={loading} className="w-full bg-amber-500 text-white py-3 rounded-lg font-bold hover:bg-amber-600 transition-colors disabled:opacity-50 mt-6 shrink-0">
                    Authorize Shipment
                  </button>
                </form>
              </div>

              {/* 3. Distributor */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/60 flex flex-col h-full">
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100">
                  <div className="p-2 bg-teal-50 rounded-lg text-teal-600"><span className="text-xl">📦</span></div>
                  <h2 className="text-lg font-bold text-slate-800">3. Distributor Intake</h2>
                </div>
                <form onSubmit={handleReceive} className="flex-1 flex flex-col">
                   <div className="flex-1 space-y-5 flex flex-col">
                     <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Incoming Batch ID</label>
                      <input type="number" value={receiveId} onChange={(e) => setReceiveId(e.target.value)} 
                        className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-teal-500 outline-none transition-all" placeholder="e.g. 1" required />
                    </div>
                    <div className="flex-1 flex items-center justify-center p-6 text-center border-2 border-dashed border-slate-100 rounded-lg bg-slate-50/50">
                       <p className="text-sm text-slate-400">Acknowledge receipt to update blockchain state and assume custody.</p>
                    </div>
                  </div>
                  
                  <button type="submit" disabled={loading} className="w-full bg-teal-600 text-white py-3 rounded-lg font-bold hover:bg-teal-700 transition-colors disabled:opacity-50 mt-6 shrink-0">
                    Confirm Receipt
                  </button>
                </form>
              </div>

            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default App;