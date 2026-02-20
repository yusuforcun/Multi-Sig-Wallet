import assert from "node:assert/strict";
import {beforeEach, describe , it} from "node:test";
import {parseEther , getAddress} from "viem";
import {network} from "hardhat";

describe("MultiSigWallet",async function(){
   const {viem} = await network.connect();
   const publicClient = await viem.getPublicClient();

   let wallet:any;
   let owner1:any;
   let owner2:any;
   let owner3:any;
   let nonOwner:any;
   let recipient:any ;

    beforeEach(async function (){
        [owner1,owner2,owner3,nonOwner,recipient]=await viem.getWalletClients();

        const owners = [
            owner1.account.address,
            owner2.account.address,
            owner3.account.address
        ];

        wallet = await viem.deployContract("MultiSigWallet",[
            owners,
            2n
        ]);
        await owner1.sendTransaction({
            to:wallet.address,
            value:parseEther("10")
        });
    });

    it("Should execute proposal when 2 out of 3 owners confirm",async function(){
        const recipientAddress = recipient.account.address;
        const amount = parseEther("1");

        const tx1 = await wallet.write.createProposal([
            recipientAddress,
            amount
        ],{account:owner1.account});

        await publicClient.waitForTransactionReceipt({hash : tx1});

        const proposalId = 1n;

        const tx2 = await wallet.write.confirmProposal([proposalId],{
            account:owner1.account
        });

        await publicClient.waitForTransactionReceipt({hash : tx2});

        const confirmed1 = await wallet.read.hasConfirmed([proposalId, owner1.account.address]);
        assert.equal(confirmed1,true,"Owner1 should have confirmed");

        const status1 = await wallet.read.getProposalStatus([proposalId]);
        assert.equal(status1[3],1n , "Should have 1 confirmation");

        const tx3 = await wallet.write.confirmProposal([proposalId],{
            account:owner2.account
        });
        await publicClient.waitForTransactionReceipt({hash : tx3});

        const confirmed2 = await wallet.read.hasConfirmed([proposalId, owner2.account.address]);
        assert.equal(confirmed2,true,"Owner2 should have confirmed");

        const status2 = await wallet.read.getProposalStatus([proposalId]);
        assert.equal(status2[3],2n,"Should have 2 confirmations");
        assert.equal(status2[4],true , "Should be executable");

        const balanceBefore = await publicClient.getBalance({address:recipientAddress});

        const tx4 = await wallet.write.executeProposal([proposalId],{
            account:owner3.account
        });
        await publicClient.waitForTransactionReceipt({hash : tx4});

        const balanceAfter = await publicClient.getBalance({address:recipientAddress});
        assert.equal(
            balanceAfter - balanceBefore ,
            amount,
            "Recipient should have received the amount"
        );

        const status3 = await wallet.read.getProposalStatus([proposalId]);
        assert.equal(status3[2],true,"Proposal should be executed");
    });

    it("Should not execute proposal with insufficient confirmations",async function(){
        const recipientAddress = recipient.account.address;
        const amount = parseEther("1");

        const tx1 = await wallet.write.createProposal([
            recipientAddress,
            amount
        ],{account:owner1.account});

        await publicClient.waitForTransactionReceipt({hash : tx1});
        const proposalId = 1n;

        const tx2 = await wallet.write.confirmProposal([proposalId],{
            account: owner1.account
        });
        await publicClient.waitForTransactionReceipt({hash : tx2});

        const balanceBefore = await publicClient.getBalance({address:recipientAddress});

        try {
            await wallet.write.executeProposal([proposalId],{
                account: owner2.account
            });
            assert.fail("Should have reverted");
        } catch (error: any) {
            assert.ok(
                error.message.includes("Not enough confirmations") ||
                error.message.includes("revert"),
                "Should revert with 'Not enough confirmations'"
            );
        }

        const balanceAfter = await publicClient.getBalance({address:recipientAddress});
        assert.equal(
            balanceAfter,
            balanceBefore,
            "Recipient should NOT receive the amount"
        );

        const status = await wallet.read.getProposalStatus([proposalId]);
        assert.equal(status[2], false, "Proposal should NOT be executed");
    });


it("Should NOT allow same owner to confirm twice", async function () {
    const recipientAddress = recipient.account.address;
    const amount = parseEther("1");
    
    // 1. Proposal oluştur
    const tx1 = await wallet.write.createProposal([
      recipientAddress,
      amount
    ], {
      account: owner1.account
    });
    await publicClient.waitForTransactionReceipt({ hash: tx1 });

    const proposalId = 1n;

    const tx2 = await wallet.write.confirmProposal([proposalId],{
        account:owner1.account
    });

    await publicClient.waitForTransactionReceipt({hash : tx2});

    const confirmed1 = await wallet.read.hasConfirmed([proposalId,owner1.account.address]);
    assert.equal(confirmed1 , true, "Owner1 should have confirmed");

    try{
        await wallet.write.confirmProposal([proposalId],{
            account:owner1.account
        });
        assert.fail("Should have reverted");
    }catch (error : any){
        assert.ok(
            error.message.includes("Already confirmed") ||
            error.message.includes("revert"),
            "Should revert with 'Already confirmed'"
        );
    }

    const status = await wallet.read.getProposalStatus([proposalId]);
    assert.equal(status[3],1n , "Should still have only one confirmation");
    
});


it("Should not allow execusting already executed proposal",async function (){

    const recipientAddress = recipient.account.address;
    const amount = parseEther("1");

    const tx1 = await wallet.write.createProposal([
        recipientAddress,
        amount
    ],{account:owner1.account});
    await publicClient.waitForTransactionReceipt({hash : tx1});

    const proposalId = 1n ;

    await wallet.write.confirmProposal([proposalId],{account:owner1.account});
    await wallet.write.confirmProposal([proposalId],{account:owner2.account});

    const tx2 = await wallet.write.executeProposal([proposalId],{account:owner3.account});
    await publicClient.waitForTransactionReceipt({hash : tx2});

    const status1 = await wallet.read.getProposalStatus([proposalId]);
    assert.equal(status1[2],true,"Proposal should be executed");

    const balanceBefore = await publicClient.getBalance({address : recipientAddress});

    try{
        await wallet.write.executeProposal([proposalId],{account:owner1.account});
        assert.fail("Should have reverted");
    }catch (error : any){
        assert.ok(
            error.message.includes("Already executed") ||
            error.message.includes("revert"),
            "Should revert with 'Already executed'"
        );
    }

    const balanceAfter = await publicClient.getBalance({address : recipientAddress});
    assert.equal(
        balanceAfter - balanceBefore,
        0n,
        "Should not transfer again"
    );
});

it ("Should not allow non-owner to create proposal",async function (){
    const recipientAddress = recipient.account.address;
    const amount = parseEther("1");

    try{
        await wallet.write.createProposal([
            recipientAddress,
            amount
        ],{account : nonOwner.account});
        assert.fail("Should have reverted");
    }catch(error : any){
        assert.ok(
            error.message.includes("not an owner") || 
            error.message.includes("revert"),
            "Should revert with 'Not an owner'"
        );
    }
})


it("Should NOT allow non-owner to confirm proposal", async function () {
    const recipientAddress = recipient.account.address;
    const amount = parseEther("1");
    
    // Owner1 proposal oluştur
    const tx1 = await wallet.write.createProposal([
      recipientAddress,
      amount
    ], {
      account: owner1.account
    });
    await publicClient.waitForTransactionReceipt({ hash: tx1 });
    
    const proposalId = 1n;
    
    // Non-owner onaylamaya çalış
    try {
      await wallet.write.confirmProposal([proposalId], {
        account: nonOwner.account
      });
      assert.fail("Should have reverted");
    } catch (error: any) {
      assert.ok(
        error.message.includes("Not an owner") ||
        error.message.includes("revert"),
        "Should revert with 'Not an owner'"
      );
    }
  });





});