# Security Policy & Architecture (安全防護政策與架構)

## 📋 Supported Versions (受支援版本)

| Version / Branch | Architecture Scope | Security Maintenance |
| :--- | :--- | :--- |
| `main` (`v2.x`) | Modular Frontend (Zero `unsafe-inline`, Zero `innerHTML`, `deepFreeze` i18n) + Dual-Flow M365 RLS & Adaptive Cards | Active (持續維護) |
| `v1.x` (Legacy) | Monolithic single-file inline script prototype | Deprecated (已停用，請升級至 `main`) |

---

## 🛡️ Enterprise Security Architecture (企業級縱深防禦架構)

This repository serves as an Enterprise Governance Demo designed with **Zero-Trust principles** and aligned with **ISO/IEC 27001 Information Security Management System (ISMS)** controls and **Hong Kong Prevention of Bribery Ordinance (POBO, Cap. 201)** audit requirements.

本示範專案遵循「零信任（Zero-Trust）」原則設計，並對標 **ISO/IEC 27001** 資訊安全管理體系控制項與香港法例第 201 章**《防止賄賂條例》（POBO）**內部審計要求：

### 1. Backend M365 Governance Controls (後端 M365 治理控制)

* **Confidentiality — Row-Level Security & Asset Ownership (機密性 — 行級權限隔離與資產歸屬)**
  * **Item-Level Isolation**: Immediately upon record creation, `Flow1` invokes the SharePoint REST API (`breakroleinheritance(copyRoleAssignments=false, clearSubscopes=true)`) to strip inherited site permissions, restricting read access strictly to the declarant, line manager, and authorized HR personnel.
  * **Group Forms Governance**: Production deployments are designed around **M365 Group Forms** (owned by the HR team site) rather than individual personal forms, preventing orphaned forms or personal OneDrive exposure upon staff offboarding.
  * *(單據建立後即時透過 SharePoint REST API 打破權限繼承，僅授權申報人、主管及 HR 讀取；正式環境採用部門 Group Forms 統一託管表單與附件，防範人員離職導致的資產孤立與個人雲端外洩風險。)*

* **Integrity — Non-Repudiable Audit Trail & Loop Defense (完整性 — 不可抵賴審計軌跡與防迴圈門閘)**
  * **System-Account Write-Back**: All approval outcomes, management directives, and closure sign-offs are written via Power Automate service connections with standardized **HKT (`China Standard Time` / UTC+8)** timestamps and a digital audit receipt.
  * **Infinite Loop Defense**: `Flow2` enforces a dual Trigger Condition gate (`Status eq '已完成歸檔'` and `DeclarantAckStatus ne '申報人已確認'`), locking out secondary triggers once the declarant's acknowledgment timestamp is recorded.
  * *(所有批示與狀態變更均由系統帳號寫入並蓋印標準香港時間戳記；子流程設有雙重前置條件門閘，寫入確認紀錄後自動阻斷二次觸發，確保審計軌跡完整且避免無窮迴圈。)*

* **Availability — Zero-License Native Ecosystem (可用性 — 零額外授權原生架構)**
  * Built exclusively on Microsoft 365 Standard Connectors (Microsoft Forms, SharePoint Online, Power Automate, Outlook, and Teams Adaptive Cards), avoiding external infrastructure dependencies or Power Platform Premium licensing bottlenecks.
  * *(全鏈路採用 M365 原生標準連接器構建，無需額外購買 Premium 授權或架設外部伺服器，確保企業級高可用性與低維運成本。)*

---

### 2. Frontend Showcase Hardening (前端展示門面資安強化)

To uphold Defense-in-Depth on the public GitHub Pages showcase (`index.html`, `assets/css/styles.css`, `assets/js/i18n.js`, `assets/js/app.js`), the static web interface enforces the following client-side controls:

為貫徹前端縱深防禦，公開展示門面採用前後端資源分離架構並實作以下安全控制：

* **Strict Content Security Policy (嚴格內容安全策略)**
  * Enforces `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; media-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none';` with zero `'unsafe-inline'` directives.
* **Zero External Network Requests (零第三方外部請求)**
  * Replaces external badge services with pure local CSS badges and uses an inline SVG `data:` favicon alongside `referrer="no-referrer"`, preventing visitor IP or referrer leakage to third-party domains.
* **DOM XSS Prevention & Input Allowlisting (DOM XSS 防護與參數白名單)**
  * Renders all dynamic simulator views strictly via `document.createElement` and `textContent` (`zero innerHTML`), validates URL query parameters (`?lang=`, `?case=`) against explicit allowlists, and formats audit currency values deterministically (`fmtHKD`).
* **Runtime Immutability (執行期字典凍結防篡改)**
  * Locks `window.DOIS_I18N` with recursive `Object.freeze` (`deepFreeze`) and `configurable: false` property descriptors to prevent runtime dictionary tampering.

---

## ⚠️ Platform Security Boundaries (GitHub Pages 託管邊界說明)

**[English]**
This showcase site is hosted statically on **GitHub Pages**, which does not support custom HTTP response headers. In accordance with W3C specifications and to avoid "security theater":

* Directives valid **only as HTTP response headers**—specifically CSP `frame-ancestors`, `Permissions-Policy`, `X-Content-Type-Options`, and `Strict-Transport-Security`—are intentionally omitted from HTML `<meta>` tags (browsers ignore them in `<meta>` and emit console warnings).
* When deploying behind an enterprise edge gateway or reverse proxy (e.g., Azure Front Door, Cloudflare, or Nginx), configure the following HTTP response headers:
  ```http
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; media-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none';
  Permissions-Policy: accelerometer=(), camera=(), geolocation=(), gyroscope=(), microphone=(), payment=()
  X-Content-Type-Options: nosniff
  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload

```

**[中文]**
本展示門面託管於 **GitHub Pages** 靜態環境，平台不支援自訂 HTTP 回應標頭。為恪守 W3C 規範並避免「安全劇院（Security Theater）」式無效設定：

* 僅對 HTTP 回應標頭生效之指令（包括 CSP `frame-ancestors`、`Permissions-Policy`、`X-Content-Type-Options` 及 `HSTS`）已刻意移出 HTML `<meta>` 標籤，避免瀏覽器忽略並在開發者工具產生警告。
* 若企業正式環境透過邊緣閘道或反向代理（如 Azure Front Door、Cloudflare 或 Nginx）部署，建議於 HTTP 回應標頭層補齊上述標準防禦標頭。

---

## 🚨 Reporting a Vulnerability (漏洞通報與揭露機制)

### Scope & Demo Boundary (評估範圍與示範邊界)

* **Out of Scope**: Placeholder tenant URLs (`demo-enterprise.local`), fictional staff identities, and simulated client-side state transitions (which execute locally in browser memory without a live backend).
* **In Scope**: Logic bypasses in Power Automate trigger conditions, SharePoint REST API permission assignment flaws, CSP bypasses, DOM manipulation vulnerabilities, or schema validation gaps in the provided templates.

### How to Report (通報途徑)

**[English]**
Please **do not** disclose potential architectural or template vulnerabilities in public issues before coordination. Report findings privately via **GitHub Security Advisories** (*Security* tab → *Report a vulnerability*) or via the contact details listed on the repository owner's GitHub profile (`@jackylawck`). Initial acknowledgment is typically provided within 3 business days.

**[中文]**
若您在流程範本、REST API 權限邏輯、JSON Schema 或前端實作中發現潛在安全缺陷，請**勿**直接於公開 Issues 揭露細節。請透過本儲存庫的 **GitHub Security Advisories**（*Security* 分頁 → *Report a vulnerability*）或專案擁有者主頁（`@jackylawck`）所載之聯絡方式進行私密通報，我們一般會於 3 個工作天內回覆確認。

