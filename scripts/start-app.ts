import { network } from "hardhat";
import express from "express";
import { parseEther, formatEther } from "viem";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

async function main() {
  console.log("Connecting to Hardhat network...");
  const { viem } = await network.connect();
  const publicClient = await viem.getPublicClient();
  const walletClients = await viem.getWalletClients();
  const [owner1, owner2, owner3] = walletClients;

  const owners = [
    owner1.account.address,
    owner2.account.address,
    owner3.account.address,
  ];

  console.log("Deploying MultiSigWallet...");
  const wallet = await viem.deployContract("MultiSigWallet", [owners, 2n]);
  console.log("Contract deployed to:", wallet.address);

  await owner1.sendTransaction({
    to: wallet.address,
    value: parseEther("10"),
  });
  console.log("Funded contract with 10 ETH");

  const app = express();
  app.use(express.json());
  app.use(express.static(join(__dirname, "..", "frontend")));

  app.get("/api/config", (_req, res) => {
    res.json({
      contractAddress: wallet.address,
      owners,
      minApprovals: "2",
    });
  });

  app.get("/api/balance", async (_req, res) => {
    try {
      const balance = await publicClient.getBalance({ address: wallet.address });
      res.json({ balance: formatEther(balance), wei: balance.toString() });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/proposals", async (_req, res) => {
    try {
      const count = await wallet.read.proposalCount();
      const list: any[] = [];
      for (let i = 1n; i <= count; i++) {
        const p = await wallet.read.proposals([i]);
        const status = await wallet.read.getProposalStatus([i]);
        list.push({
          id: i.toString(),
          to: p[0],
          amount: formatEther(p[1]),
          executed: p[2],
          confirmations: p[3].toString(),
          canExecute: status[4],
        });
      }
      res.json(list);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/create-proposal", async (req, res) => {
    try {
      const { to, amount } = req.body;
      if (!to || !amount) {
        return res.status(400).json({ error: "to and amount required" });
      }
      const tx = await wallet.write.createProposal([to, parseEther(String(amount))], {
        account: owner1.account,
      });
      await publicClient.waitForTransactionReceipt({ hash: tx });
      res.json({ success: true, tx });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/confirm", async (req, res) => {
    try {
      const { proposalId, ownerIndex } = req.body;
      const idx = Number(ownerIndex ?? 0);
      const account = walletClients[idx]?.account ?? owner1.account;
      const tx = await wallet.write.confirmProposal([BigInt(proposalId)], {
        account,
      });
      await publicClient.waitForTransactionReceipt({ hash: tx });
      res.json({ success: true, tx });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/execute", async (req, res) => {
    try {
      const { proposalId } = req.body;
      const tx = await wallet.write.executeProposal([BigInt(proposalId)], {
        account: owner1.account,
      });
      await publicClient.waitForTransactionReceipt({ hash: tx });
      res.json({ success: true, tx });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  const PORT = 3000;
  app.listen(PORT, () => {
    console.log("\n✅ Multi-Sig Wallet uygulaması çalışıyor!");
    console.log(`   Arayüz: http://localhost:${PORT}`);
    console.log(`   Contract: ${wallet.address}\n`);
  });
}

main().catch(console.error);
