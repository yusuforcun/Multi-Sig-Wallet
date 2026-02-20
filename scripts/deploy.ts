import { network } from "hardhat";
import { parseEther } from "viem";

async function main() {
  console.log("Deploying MultiSigWallet...\n");

  const { viem } = await network.connect();
  const [deployer, owner1, owner2, owner3] = await viem.getWalletClients();

  console.log("Deployer:", deployer.account.address);
  console.log("Owner 1:", owner1.account.address);
  console.log("Owner 2:", owner2.account.address);
  console.log("Owner 3:", owner3.account.address);
  console.log("");

  // Owner adreslerini array olarak hazırla
  const owners = [
    owner1.account.address,
    owner2.account.address,
    owner3.account.address,
  ];

  // Minimum onay sayısı (2/3 için 2)
  const minimumApprovals = 2n;

  console.log("Deploying contract with:");
  console.log("  Owners:", owners);
  console.log("  Minimum Approvals:", minimumApprovals.toString());
  console.log("");

  // Contract'ı deploy et
  const wallet = await viem.deployContract("MultiSigWallet", [
    owners,
    minimumApprovals,
  ]);

  console.log("MultiSigWallet deployed to:", wallet.address);
  console.log("");

  // Contract'a test için ETH gönder (opsiyonel)
  console.log("Sending 10 ETH to MultiSigWallet for testing...");
  await deployer.sendTransaction({
    to: wallet.address,
    value: parseEther("10"),
  });

  const balance = await (await viem.getPublicClient()).getBalance({
    address: wallet.address,
  });
  console.log("MultiSigWallet balance:", balance.toString(), "wei");
  console.log("");

  console.log("✅ Deployment completed successfully!");
  console.log("");
  console.log("Contract Address:", wallet.address);
  console.log("Owners:", owners);
  console.log("Minimum Approvals:", minimumApprovals.toString());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
