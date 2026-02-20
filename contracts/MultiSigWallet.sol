// SPDX-License-Identifier:MIT
pragma solidity ^0.8.20;

contract MultiSigWallet{
    address[] public owners;
    
    uint256 public minimumApprovals;
    
    struct Proposal {
        address to;
        uint256 amount;
        bool executed;
        uint256 confirmations;
    }
    
    mapping(uint256 => Proposal) public proposals;
    mapping(uint256 => mapping(address => bool)) public hasConfirmed;
    mapping(address => bool) public isOwner;
    
    uint256 public proposalCount;
    
    event ProposalCreated(uint256 indexed proposalId, address indexed to, uint256 amount);
    event ProposalConfirmed(uint256 indexed proposalId, address indexed owner);
    event ProposalExecuted(uint256 indexed proposalId);

    
    constructor(address[] memory _owners, uint256 _minimumApprovals){
        require(_owners.length > 0 ,"Owners required");
        require(_minimumApprovals > 0 && _minimumApprovals <= _owners.length,"Invalid threshold");

        for(uint256 i=0 ; i< _owners.length ; i++){
            require( _owners[i] != address(0),"Invalid owner");
            require( !isOwner[_owners[i]],"Dublicate Owner");
            owners.push(_owners[i]);
            isOwner[_owners[i]] = true;
        }
        minimumApprovals = _minimumApprovals;
    }

receive() external payable{}

function createProposal(address _to,uint256 _amount) public {
    require(isOwner[msg.sender],"Not an owner");
    require(_to != address(0),"Invalid address");
    require(_amount > 0 , "Amount must be bigger than 0");

    proposalCount++;

    proposals[proposalCount] = Proposal({
        to:_to,
        amount:_amount,
        executed:false,
        confirmations:0
    });

    emit ProposalCreated(proposalCount, _to , _amount);
}

function confirmProposal(uint256 _proposalId) public {
    require(isOwner[msg.sender],"Not an owner");
    require(_proposalId > 0 &&  _proposalId <= proposalCount,"Invalid proposal");
    require(!proposals[_proposalId].executed,"Already executed");
    require(!hasConfirmed[_proposalId][msg.sender],"Already confirmed");

    hasConfirmed[_proposalId][msg.sender] = true ;
    proposals[_proposalId].confirmations++;

    emit ProposalConfirmed(_proposalId,msg.sender);
}

function executeProposal(uint256 _proposalId)public {
    require(_proposalId >0 && _proposalId <= proposalCount,"Invalid proposal");
    require(!proposals[_proposalId].executed,"Already executed");
    require(proposals[_proposalId].confirmations >= minimumApprovals,"Not enough confirmations");
    require(proposals[_proposalId].amount <= address(this).balance,"Insufficient balance");
    Proposal storage proposal = proposals[_proposalId];
    proposal.executed = true ;
    payable(proposal.to).transfer(proposal.amount);
    emit ProposalExecuted(_proposalId);

}

function getProposalStatus(uint256 _proposalId)public view returns (
    address to,
    uint256 amount,
    bool executed,
    uint256 confirmations,
    bool canExecute
){
    require(_proposalId >0 && _proposalId <= proposalCount,"Invalid proposal");

    Proposal memory proposal = proposals[_proposalId];
    
    bool _canExecute = !proposal.executed &&
    proposal.confirmations >= minimumApprovals &&
    address(this).balance >= proposal.amount;
    
    return(proposal.to ,
           proposal.amount,
           proposal.executed,
           proposal.confirmations,
           _canExecute
    );
    }
}
