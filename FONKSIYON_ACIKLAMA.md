# TEMEL FONKSIYONLAR AÇIKLAMASI

## 1. createProposal() - Transfer Önerisi Oluştur

### Ne Yapar?
- Yeni bir transfer önerisi oluşturur
- Proposal ID'si otomatik artar (1, 2, 3...)
- Proposal'ı mapping'e kaydeder

### Adımlar:
1. Parametreleri al: `_to` (gönderilecek adres), `_amount` (miktar)
2. Sadece owner çağırabilir (modifier veya require)
3. Proposal ID'yi artır: `proposalCount++`
4. Yeni Proposal oluştur ve mapping'e kaydet
5. Event tetikle: `emit ProposalCreated(...)`

### Kod Yapısı:
```solidity
function createProposal(address _to, uint256 _amount) public {
    require(isOwner[msg.sender], "Not an owner");
    
    proposalCount++;
    
    proposals[proposalCount] = Proposal({
        to: _to,
        amount: _amount,
        executed: false,
        confirmations: 0
    });
    
    emit ProposalCreated(proposalCount, _to, _amount);
}
```

---

## 2. confirmProposal() - Öneriyi Onayla

### Ne Yapar?
- Bir owner bir proposal'ı onaylar
- Aynı owner aynı proposal'ı iki kez onaylayamaz
- Proposal zaten execute edilmişse onaylanamaz
- Onay sayısını artırır

### Adımlar:
1. Proposal ID'yi al: `_proposalId`
2. Kontrol: Sadece owner çağırabilir
3. Kontrol: Proposal var mı? (proposalCount'tan küçük mü?)
4. Kontrol: Proposal execute edilmiş mi?
5. Kontrol: Bu owner daha önce onaylamış mı?
6. Onayı kaydet: `hasConfirmed[_proposalId][msg.sender] = true`
7. Onay sayısını artır: `proposals[_proposalId].confirmations++`
8. Event tetikle

### Kod Yapısı:
```solidity
function confirmProposal(uint256 _proposalId) public {
    require(isOwner[msg.sender], "Not an owner");
    require(_proposalId > 0 && _proposalId <= proposalCount, "Invalid proposal");
    require(!proposals[_proposalId].executed, "Already executed");
    require(!hasConfirmed[_proposalId][msg.sender], "Already confirmed");
    
    hasConfirmed[_proposalId][msg.sender] = true;
    proposals[_proposalId].confirmations++;
    
    emit ProposalConfirmed(_proposalId, msg.sender);
}
```

---

## 3. executeProposal() - Transferi Gerçekleştir

### Ne Yapar?
- Yeterli onay varsa transferi yapar
- Sadece bir kez execute edilebilir
- Contract'ın yeterli bakiyesi olmalı

### Adımlar:
1. Proposal ID'yi al
2. Kontrol: Proposal var mı?
3. Kontrol: Zaten execute edilmiş mi?
4. Kontrol: Yeterli onay var mı? (`confirmations >= minimumApprovals`)
5. Kontrol: Contract'ın yeterli bakiyesi var mı?
6. Transfer yap: `payable(_to).transfer(_amount)`
7. Proposal'ı executed olarak işaretle
8. Event tetikle

### Kod Yapısı:
```solidity
function executeProposal(uint256 _proposalId) public {
    require(_proposalId > 0 && _proposalId <= proposalCount, "Invalid proposal");
    require(!proposals[_proposalId].executed, "Already executed");
    require(
        proposals[_proposalId].confirmations >= minimumApprovals,
        "Not enough confirmations"
    );
    require(
        address(this).balance >= proposals[_proposalId].amount,
        "Insufficient balance"
    );
    
    Proposal storage proposal = proposals[_proposalId];
    proposal.executed = true;
    
    payable(proposal.to).transfer(proposal.amount);
    
    emit ProposalExecuted(_proposalId);
}
```

---

## 4. getProposalStatus() - Öneri Durumunu Kontrol Et

### Ne Yapar?
- Bir proposal'ın durumunu döndürür
- View fonksiyonu (gas harcamaz)

### Ne Döndürür?
- Proposal bilgilerini (to, amount, executed, confirmations)
- Veya sadece belirli bilgileri

### Kod Yapısı (Seçenek 1 - Tüm bilgi):
```solidity
function getProposalStatus(uint256 _proposalId) public view returns (
    address to,
    uint256 amount,
    bool executed,
    uint256 confirmations
) {
    require(_proposalId > 0 && _proposalId <= proposalCount, "Invalid proposal");
    
    Proposal memory proposal = proposals[_proposalId];
    return (
        proposal.to,
        proposal.amount,
        proposal.executed,
        proposal.confirmations
    );
}
```

### Kod Yapısı (Seçenek 2 - Sadece durum):
```solidity
function getProposalStatus(uint256 _proposalId) public view returns (
    bool executed,
    uint256 confirmations,
    bool canExecute
) {
    require(_proposalId > 0 && _proposalId <= proposalCount, "Invalid proposal");
    
    Proposal memory proposal = proposals[_proposalId];
    bool _canExecute = !proposal.executed && 
                       proposal.confirmations >= minimumApprovals &&
                       address(this).balance >= proposal.amount;
    
    return (
        proposal.executed,
        proposal.confirmations,
        _canExecute
    );
}
```

---

## ÖNEMLİ NOTLAR:

### 1. Constructor Gerekli!
- Owner'ları ve minimumApprovals'ı ayarlamak için constructor gerekli
- Yoksa contract çalışmaz!

### 2. receive() Fonksiyonu
- Contract'a ETH göndermek için `receive()` veya `fallback()` gerekli
- Yoksa contract'a para gönderilemez

### 3. Modifier Kullanımı (Opsiyonel)
- `onlyOwner` modifier'ı kullanabilirsin
- Kod tekrarını azaltır

### 4. Gas Optimizasyonu
- `storage` yerine `memory` kullan (okuma için)
- Gereksiz kontrollerden kaçın
