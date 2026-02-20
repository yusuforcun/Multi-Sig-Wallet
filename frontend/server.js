// Basit Express server - Contract ile entegrasyon için
import express from 'express';
import { createServer } from 'http';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { network } from 'hardhat';
import { parseEther, formatEther } from 'viem';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
app.use(express.json());
app.use(express.static(join(__dirname)));

let walletContract = null;
let publicClient = null;
let walletClients = null;

// Hardhat'a bağlan
async function initHardhat() {
    const { viem } = await network.connect();
    publicClient = await viem.getPublicClient();
    walletClients = await viem.getWalletClients();
    
    // Contract deploy et (eğer yoksa)
    try {
        // Burada deploy edilmiş contract address'ini kullan
        // Şimdilik deploy ediyoruz
        const [owner1, owner2, owner3] = walletClients;
        const owners = [
            owner1.account.address,
            owner2.account.address,
            owner3.account.address
        ];
        
        walletContract = await viem.deployContract("MultiSigWallet", [owners, 2n]);
        console.log("Contract deployed to:", walletContract.address);
        
        // Contract'a ETH gönder
        await owner1.sendTransaction({
            to: walletContract.address,
            value: parseEther("10")
        });
    } catch (error) {
        console.error("Deploy error:", error);
    }
}

// API Routes
app.get('/api/contract-info', async (req, res) => {
    try {
        const balance = await publicClient.getBalance({ address: walletContract.address });
        const owners = await Promise.all([
            walletContract.read.owners([0n]),
            walletContract.read.owners([1n]),
            walletContract.read.owners([2n])
        ]);
        const minApprovals = await walletContract.read.minimumApprovals();
        
        res.json({
            address: walletContract.address,
            balance: formatEther(balance),
            owners: owners,
            minApprovals: minApprovals.toString()
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/create-proposal', async (req, res) => {
    try {
        const { to, amount } = req.body;
        const [owner1] = walletClients;
        
        const tx = await walletContract.write.createProposal([to, parseEther(amount)], {
            account: owner1.account
        });
        await publicClient.waitForTransactionReceipt({ hash: tx });
        
        res.json({ success: true, tx });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/proposals', async (req, res) => {
    try {
        const proposalCount = await walletContract.read.proposalCount();
        const proposals = [];
        
        for (let i = 1n; i <= proposalCount; i++) {
            const proposal = await walletContract.read.proposals([i]);
            const status = await walletContract.read.getProposalStatus([i]);
            proposals.push({
                id: i.toString(),
                to: proposal.to,
                amount: formatEther(proposal.amount),
                executed: proposal.executed,
                confirmations: proposal.confirmations.toString(),
                canExecute: status[4]
            });
        }
        
        res.json(proposals);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/confirm-proposal', async (req, res) => {
    try {
        const { proposalId, ownerIndex } = req.body;
        const owner = walletClients[ownerIndex];
        
        const tx = await walletContract.write.confirmProposal([BigInt(proposalId)], {
            account: owner.account
        });
        await publicClient.waitForTransactionReceipt({ hash: tx });
        
        res.json({ success: true, tx });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/execute-proposal', async (req, res) => {
    try {
        const { proposalId } = req.body;
        const [owner1] = walletClients;
        
        const tx = await walletContract.write.executeProposal([BigInt(proposalId)], {
            account: owner1.account
        });
        await publicClient.waitForTransactionReceipt({ hash: tx });
        
        res.json({ success: true, tx });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

const PORT = 3000;
initHardhat().then(() => {
    app.listen(PORT, () => {
        console.log(`🚀 Server running on http://localhost:${PORT}`);
        console.log(`📱 Open http://localhost:${PORT} in your browser`);
    });
});
