import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("MultiSigWalletModule", (m) => {
  // Owner adreslerini buraya ekle (3 owner örneği)
  // Gerçek deploy'da kendi adreslerini kullan!
  const owners = [
    "0x70997970C51812dc3A010C7d01b50e0d17dc79C8", // Owner 1
    "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", // Owner 2
    "0x90F79bf6EB2c4f870365E785982E1f101E93b906", // Owner 3
  ];

  // Minimum onay sayısı (2/3 için 2)
  const minimumApprovals = 2n;

  const multiSigWallet = m.contract("MultiSigWallet", [owners, minimumApprovals]);

  return { multiSigWallet };
});
