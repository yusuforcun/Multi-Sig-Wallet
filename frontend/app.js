const API = "";

async function loadConfig() {
  const res = await fetch(API + "/api/config");
  if (!res.ok) throw new Error("Config yüklenemedi. Sunucu çalışıyor mu?");
  const data = await res.json();
  document.getElementById("contractAddress").textContent =
    data.contractAddress || "-";
  document.getElementById("owners").textContent =
    Array.isArray(data.owners)
      ? data.owners.map((a) => a.slice(0, 6) + "..." + a.slice(-4)).join(", ")
      : "-";
  document.getElementById("minApprovals").textContent =
    data.minApprovals || "-";
  return data;
}

async function loadBalance() {
  try {
    const res = await fetch(API + "/api/balance");
    if (!res.ok) return;
    const data = await res.json();
    document.getElementById("contractBalance").textContent =
      data.balance != null ? data.balance + " ETH" : "-";
  } catch (_) {}
}

async function loadProposals() {
  const el = document.getElementById("proposalsList");
  el.innerHTML = "Yükleniyor...";
  try {
    const res = await fetch(API + "/api/proposals");
    if (!res.ok) throw new Error("Proposal'lar alınamadı");
    const list = await res.json();
    if (list.length === 0) {
      el.innerHTML = "<p style='color:#888'>Henüz proposal yok.</p>";
      return;
    }
    el.innerHTML = list
      .map((p) => {
        const statusClass = p.executed
          ? "executed"
          : p.canExecute
          ? "executable"
          : "";
        const statusText = p.executed ? "Execute edildi" : "Bekliyor";
        const statusBadge = p.executed ? "status-executed" : "status-pending";
        return `
          <div class="proposal-item ${statusClass}">
            <strong>Proposal #${p.id}</strong>
            <span class="status-badge ${statusBadge}">${statusText}</span>
            <p>Alıcı: ${String(p.to).slice(0, 10)}...${String(p.to).slice(-8)}</p>
            <p>Miktar: ${p.amount} ETH</p>
            <p>Onay: ${p.confirmations} / 2</p>
            <div class="proposal-actions">
              ${!p.executed ? `<button class="small" onclick="confirmProposalById('${p.id}')">Onayla (Owner 0)</button>
              <button class="small" onclick="confirmProposalById('${p.id}', 1)">Onayla (Owner 1)</button>
              <button class="small" onclick="confirmProposalById('${p.id}', 2)">Onayla (Owner 2)</button>` : ""}
              ${p.canExecute ? `<button class="small" onclick="executeProposalById('${p.id}')">Execute Et</button>` : ""}
            </div>
          </div>
        `;
      })
      .join("");
  } catch (e) {
    el.innerHTML = `<p style="color:#f44336">${e.message}</p>`;
  }
}

async function createProposal() {
  const to = document.getElementById("recipientAddress").value.trim();
  const amount = document.getElementById("proposalAmount").value.trim();
  const alertEl = document.getElementById("createProposalAlert");
  if (!to || !amount) {
    alertEl.innerHTML =
      '<div class="alert alert-error">Alıcı ve miktar girin.</div>';
    return;
  }
  alertEl.innerHTML = '<div class="alert alert-info">Gönderiliyor...</div>';
  try {
    const res = await fetch(API + "/api/create-proposal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, amount }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    alertEl.innerHTML =
      '<div class="alert alert-success">Proposal oluşturuldu.</div>';
    document.getElementById("recipientAddress").value = "";
    document.getElementById("proposalAmount").value = "";
    loadProposals();
    loadBalance();
  } catch (e) {
    alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
  }
}

async function confirmProposal() {
  const proposalId = document.getElementById("confirmProposalId").value;
  const ownerIndex = document.getElementById("confirmOwnerIndex").value || "0";
  const alertEl = document.getElementById("confirmAlert");
  if (!proposalId) {
    alertEl.innerHTML =
      '<div class="alert alert-error">Proposal ID girin.</div>';
    return;
  }
  alertEl.innerHTML = '<div class="alert alert-info">Onaylanıyor...</div>';
  try {
    const res = await fetch(API + "/api/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ proposalId, ownerIndex: Number(ownerIndex) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    alertEl.innerHTML =
      '<div class="alert alert-success">Proposal onaylandı.</div>';
    document.getElementById("confirmProposalId").value = "";
    loadProposals();
  } catch (e) {
    alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
  }
}

async function confirmProposalById(id, ownerIndex = 0) {
  document.getElementById("confirmProposalId").value = id;
  document.getElementById("confirmOwnerIndex").value = String(ownerIndex);
  await confirmProposal();
}

async function executeProposal() {
  const proposalId = document.getElementById("executeProposalId").value;
  const alertEl = document.getElementById("executeAlert");
  if (!proposalId) {
    alertEl.innerHTML =
      '<div class="alert alert-error">Proposal ID girin.</div>';
    return;
  }
  alertEl.innerHTML = '<div class="alert alert-info">Execute ediliyor...</div>';
  try {
    const res = await fetch(API + "/api/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ proposalId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    alertEl.innerHTML =
      '<div class="alert alert-success">Proposal execute edildi. Transfer tamamlandı.</div>';
    document.getElementById("executeProposalId").value = "";
    loadProposals();
    loadBalance();
  } catch (e) {
    alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
  }
}

async function executeProposalById(id) {
  document.getElementById("executeProposalId").value = id;
  await executeProposal();
}

window.addEventListener("load", async () => {
  try {
    await loadConfig();
    await loadBalance();
    await loadProposals();
  } catch (e) {
    document.getElementById("contractAddress").textContent =
      "Sunucuya bağlanılamadı. 'npm run app' çalıştırın.";
    document.getElementById("proposalsList").innerHTML =
      "<p style='color:#f44336'>" + e.message + "</p>";
  }
});
