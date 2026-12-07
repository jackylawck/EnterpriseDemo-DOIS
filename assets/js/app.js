(function () {
  "use strict";

  const I18N = window.DOIS_I18N;
  if (!I18N) return;

  const root = document.getElementById("simAppRoot");
  const stepperBar = document.getElementById("stepperBar");
  const langBtn = document.getElementById("langBtn");
  const simSection = document.getElementById("simulatorSection");

  // 純 DOM 建構器：100% 杜絕 innerHTML 與 DOM XSS
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        const v = attrs[k];
        if (v === undefined || v === null || v === false) return;
        if (k === "className") node.className = v;
        else if (k === "text") node.textContent = String(v);
        else if (k === "value") node.value = String(v);
        else if (k === "checked") node.checked = Boolean(v);
        else if (k === "selected") node.selected = Boolean(v);
        else if (k === "htmlFor") node.htmlFor = String(v);
        else if (k.indexOf("on") === 0 && typeof v === "function") {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          node.setAttribute(k, String(v));
        }
      });
    }
    if (children !== undefined && children !== null) {
      const list = Array.isArray(children) ? children : [children];
      list.forEach(function (child) {
        if (child === undefined || child === null || child === false) return;
        if (typeof child === "string" || typeof child === "number") {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function tpl(str, map) {
    let out = String(str);
    Object.keys(map).forEach(function (k) {
      out = out.split("{" + k + "}").join(String(map[k]));
    });
    return out;
  }

  // 確定性港幣金額格式化（不依賴瀏覽器語系，確保跨裝置審計字面一致）
  function fmtHKD(n) {
    const num = Number(n);
    if (!Number.isFinite(num) || num < 0) return "HKD 0";
    const parts = (Number.isInteger(num) ? String(num) : num.toFixed(2)).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return "HKD " + parts.join(".");
  }

  function getHKTTimestamp() {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const hkt = new Date(utcMs + 8 * 3600000);
    const pad = function (n) { return String(n).padStart(2, "0"); };
    return hkt.getFullYear() + "-" + pad(hkt.getMonth() + 1) + "-" + pad(hkt.getDate()) +
      " " + pad(hkt.getHours()) + ":" + pad(hkt.getMinutes()) + ":" + pad(hkt.getSeconds());
  }

  function getDateCompactHKT() {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const hkt = new Date(utcMs + 8 * 3600000);
    const pad = function (n) { return String(n).padStart(2, "0"); };
    return String(hkt.getFullYear()) + pad(hkt.getMonth() + 1) + pad(hkt.getDate());
  }

  // 嚴格 URL 參數白名單驗證
  function readValidatedParams() {
    let rawLang = "";
    let rawCase = "";
    try {
      const params = new URLSearchParams(window.location.search);
      rawLang = (params.get("lang") || "").trim().toLowerCase();
      rawCase = (params.get("case") || "").trim().toLowerCase();
    } catch (_) {
      // Ignore malformed search string
    }
    const lang = I18N.allowedLangs.indexOf(rawLang) !== -1 ? rawLang : "zh";
    const caseKey = I18N.allowedCases.indexOf(rawCase) !== -1 ? rawCase : "festive";
    return { lang: lang, caseKey: caseKey };
  }

  function syncUrlParams(lang, caseKey) {
    try {
      if (window.location.protocol === "file:") return;
      const url = new URL(window.location.href);
      url.searchParams.set("lang", lang);
      url.searchParams.set("case", caseKey);
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    } catch (_) {
      // Safe fallback in restricted browsing contexts
    }
  }

  function buildCaseState(caseKey, lang) {
    const preset = I18N.cases[caseKey] || I18N.cases.festive;
    const localized = preset[lang];
    const idStr = String(preset.itemId).padStart(3, "0");
    return {
      lang: lang,
      caseKey: preset.id,
      step: 1,
      errorMsg: "",
      itemId: preset.itemId,
      caseId: "DEC-" + getDateCompactHKT() + "-" + idStr,
      status: "待HR初審",
      form: {
        declarantName: localized.declarantName,
        declarantEmail: localized.declarantEmail,
        department: localized.department,
        providerNameTitle: localized.providerNameTitle,
        providerCompany: localized.providerCompany,
        relationship: localized.relationship,
        occasion: localized.occasion,
        giftDetails: localized.giftDetails,
        estimatedValue: localized.estimatedValue,
        attachmentName: localized.attachmentName,
        attachmentSize: localized.attachmentSize,
        commitment: true
      },
      submitTime: "",
      hrResult: "",
      hrComments: localized.defaultHrComments,
      hrTime: "",
      mdDecision: preset.defaultDecision,
      mdComments: "",
      mdTime: "",
      disposalLog: "",
      hrArchived: false,
      hrArchiveTime: "",
      ackDone: false,
      ackTime: ""
    };
  }

  const initial = readValidatedParams();
  let state = buildCaseState(initial.caseKey, initial.lang);

  function getDeptLabel(val) {
    const found = I18N.departments.find(function (d) { return d.val === val; });
    return found ? found[state.lang] : "-";
  }

  function getDisposalLabel(val) {
    const found = I18N.disposalOptions.find(function (d) { return d.val === val; });
    return found ? found[state.lang] : val;
  }

  function getStatusLabel(statusVal) {
    const entry = I18N.statusLabels[statusVal];
    return entry ? entry[state.lang] : statusVal;
  }

  function applyStaticI18n() {
    const lang = state.lang;
    const meta = I18N.meta[lang];
    const ui = I18N.ui[lang];

    document.documentElement.lang = meta.htmlLang;
    document.title = meta.title;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute("content", meta.description);

    document.querySelectorAll("[data-i18n]").forEach(function (node) {
      const key = node.getAttribute("data-i18n");
      if (Object.prototype.hasOwnProperty.call(ui, key)) {
        node.textContent = ui[key];
      }
    });
  }

  function updateStepper() {
    stepperBar.querySelectorAll(".step-pill").forEach(function (pill) {
      const s = Number(pill.getAttribute("data-step"));
      pill.classList.remove("current", "done");
      if (s === state.step) pill.classList.add("current");
      else if (s < state.step) pill.classList.add("done");
    });
  }

  function makeField(labelText, inputEl, extraClass) {
    return el("div", { className: extraClass ? "sim-field " + extraClass : "sim-field" }, [
      el("label", { htmlFor: inputEl.id, text: labelText }),
      inputEl
    ]);
  }

  function makeFactGrid(pairs) {
    return el("div", { className: "fact-grid" }, pairs.map(function (p) {
      return el("div", null, [
        el("span", { className: "fact-key", text: p[0] }),
        el("span", { className: "fact-val", text: p[1] })
      ]);
    }));
  }

  function buildAuditReceiptText() {
    const isEn = state.lang === "en";
    const s = I18N.sim[state.lang];
    const f = state.form;
    if (isEn) {
      return [
        "Enterprise Demo Framework - Anti-Corruption Audit Trail",
        "System: EnterpriseDemo-DOIS | Compliance: HK POBO Cap. 201 & ISO/IEC 27001",
        "=========================================================================",
        "Case Serial No. (Title): " + state.caseId,
        "SharePoint List: Demo_Gift_Declarations (Item ID: " + state.itemId + ")",
        "Row-Level Security (RLS): Role Inheritance Broken (Declarant + Manager + HR Only)",
        "Final Workflow Status: " + getStatusLabel(state.status),
        "",
        "[Part A: Declaration Details]",
        "Declarant: " + f.declarantName + " (" + f.declarantEmail + ") | Dept: " + getDeptLabel(f.department),
        "Offeror: " + f.providerNameTitle + " @ " + f.providerCompany,
        "Relationship: " + f.relationship + " | Occasion: " + f.occasion,
        "Gift / Advantage: " + f.giftDetails + " | Est. Value: " + fmtHKD(f.estimatedValue),
        "Attachment Archived: " + f.attachmentName + " (" + f.attachmentSize + " bytes)",
        "Submitted At (HKT): " + state.submitTime,
        "",
        "[Part B: HR Compliance Review]",
        "Result: " + state.hrResult + " | Reviewed At (HKT): " + state.hrTime,
        "HR Comments: " + (state.hrComments || s.defaultHrFallback),
        "",
        "[Part C: Management Statutory Directive (Adaptive Card v1.4)]",
        "Directive: " + getDisposalLabel(state.mdDecision),
        "Management Comments: " + (state.mdComments || s.defaultMdFallback),
        "Approved At (HKT): " + state.mdTime,
        "",
        "[Part D: Physical Disposal & Closed-Loop Sign-Off]",
        "Disposal Action Log: " + state.disposalLog,
        "Archived At (HKT): " + state.hrArchiveTime,
        "Declarant Ack Status: Declarant Acknowledged",
        "Declarant Ack Timestamp (HKT): " + state.ackTime,
        "Flow2 Infinite Loop Gate: LOCKED (Prevents secondary trigger)"
      ].join("\n");
    }
    return [
      "Enterprise Demo Framework - 企業防貪合規審計存證報告",
      "系統：EnterpriseDemo-DOIS ｜ 合規基準：香港法例第201章 POBO 及 ISO/IEC 27001",
      "=========================================================================",
      "案卷流水號 (Title)：" + state.caseId,
      "SharePoint 清單：Demo_Gift_Declarations (項目編號: " + state.itemId + ")",
      "零信任權限隔離 (RLS)：已打破權限繼承（僅限申報人、主管及 HR 讀取）",
      "最終流程狀態：" + getStatusLabel(state.status),
      "",
      "【甲部：申報內容】",
      "申報同事：" + f.declarantName + " (" + f.declarantEmail + ") ｜ 部門：" + getDeptLabel(f.department),
      "提供者：" + f.providerNameTitle + "（" + f.providerCompany + "）",
      "業務關係：" + f.relationship + " ｜ 獲贈場合：" + f.occasion,
      "饋贈/利益詳情：" + f.giftDetails + " ｜ 估值：" + fmtHKD(f.estimatedValue),
      "永久歸檔附件：" + f.attachmentName + " (" + f.attachmentSize + " bytes)",
      "申報提交時間 (HKT)：" + state.submitTime,
      "",
      "【乙部：HR 合規初審】",
      "初審結果：" + state.hrResult + " ｜ 審查時間 (HKT)：" + state.hrTime,
      "HR 初審備註：" + (state.hrComments || s.defaultHrFallback),
      "",
      "【丙部：管理層法定批示（Adaptive Card v1.4）】",
      "法定處置批示：" + getDisposalLabel(state.mdDecision),
      "管理層附加指示：" + (state.mdComments || s.defaultMdFallback),
      "批核時間 (HKT)：" + state.mdTime,
      "",
      "【丁部：實體處置落實與雙向閉環確認】",
      "處置落實記錄：" + state.disposalLog,
      "HR 歸檔時間 (HKT)：" + state.hrArchiveTime,
      "申報人確認狀態：申報人已確認",
      "申報人確認時間戳記 (HKT)：" + state.ackTime,
      "Flow2 防無限迴圈門閘：已鎖定阻斷（杜絕二次觸發）"
    ].join("\n");
  }

  function triggerBlobDownload(filename, textContent) {
    const blob = new Blob(["\uFEFF" + textContent], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function scrollToSim() {
    if (simSection && typeof simSection.scrollIntoView === "function") {
      simSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function renderStep1() {
    const s = I18N.sim[state.lang];
    const f = state.form;

    const presetButtons = I18N.allowedCases.map(function (cKey) {
      const cObj = I18N.cases[cKey];
      return el("button", {
        type: "button",
        className: state.caseKey === cKey ? "btn-mini active" : "btn-mini",
        text: cObj.btnLabel[state.lang],
        onClick: function () {
          state = buildCaseState(cKey, state.lang);
          syncUrlParams(state.lang, state.caseKey);
          render();
        }
      });
    });

    const deptSelect = el("select", {
      className: "sim-select",
      id: "fDept",
      onChange: function (e) { state.form.department = e.target.value; }
    }, I18N.departments.map(function (d) {
      return el("option", { value: d.val, selected: f.department === d.val, text: d[state.lang] });
    }));

    const commitCheckbox = el("input", {
      type: "checkbox",
      id: "fCommit",
      checked: f.commitment,
      onChange: function (e) { state.form.commitment = e.target.checked; }
    });

    const nodes = [
      el("div", { className: "sim-header-row" }, [
        el("h3", { text: s.s1Title }),
        el("div", { className: "preset-group" }, presetButtons)
      ]),
      el("div", { className: "sim-grid-3" }, [
        makeField(s.q1, el("input", {
          className: "sim-input", id: "fName", maxlength: "40", value: f.declarantName,
          onInput: function (e) { state.form.declarantName = e.target.value; }
        })),
        makeField(s.q2, deptSelect),
        makeField(s.q8, el("input", {
          className: "sim-input", id: "fVal", type: "number", min: "0", step: "1", value: f.estimatedValue,
          onInput: function (e) { state.form.estimatedValue = e.target.value; }
        }))
      ]),
      el("div", { className: "sim-grid-2" }, [
        makeField(s.q3, el("input", {
          className: "sim-input", id: "fProvName", value: f.providerNameTitle,
          onInput: function (e) { state.form.providerNameTitle = e.target.value; }
        })),
        makeField(s.q4, el("input", {
          className: "sim-input", id: "fProvCo", value: f.providerCompany,
          onInput: function (e) { state.form.providerCompany = e.target.value; }
        })),
        makeField(s.q5, el("input", {
          className: "sim-input", id: "fRel", value: f.relationship,
          onInput: function (e) { state.form.relationship = e.target.value; }
        })),
        makeField(s.q6, el("input", {
          className: "sim-input", id: "fOcc", value: f.occasion,
          onInput: function (e) { state.form.occasion = e.target.value; }
        }))
      ]),
      el("div", { className: "sim-grid-2" }, [
        makeField(s.q7, el("input", {
          className: "sim-input", id: "fDetails", value: f.giftDetails,
          onInput: function (e) { state.form.giftDetails = e.target.value; }
        })),
        makeField(s.q9, el("input", {
          className: "sim-input", id: "fAttach", value: f.attachmentName,
          onInput: function (e) { state.form.attachmentName = e.target.value; }
        }))
      ]),
      el("div", { className: "decl-box" }, [
        el("label", { className: "decl-label", htmlFor: "fCommit" }, [
          commitCheckbox,
          el("span", { text: s.q10 })
        ])
      ])
    ];

    if (state.errorMsg) {
      nodes.push(el("div", { className: "alert-box alert-warn mt-14", text: "⚠️ " + state.errorMsg }));
    }

    nodes.push(el("div", { className: "action-bar" }, [
      el("span", { className: "hint-text", text: s.s1Hint }),
      el("button", {
        type: "button",
        className: "btn-primary",
        text: s.s1Submit,
        onClick: function () {
          const f2 = state.form;
          const vNum = Number(f2.estimatedValue);
          if (!f2.declarantName.trim() || !f2.department || !f2.providerNameTitle.trim() ||
              !f2.providerCompany.trim() || !f2.giftDetails.trim() ||
              f2.estimatedValue === "" || !Number.isFinite(vNum) || vNum < 0) {
            state.errorMsg = s.errFields;
            render();
            return;
          }
          if (!f2.commitment) {
            state.errorMsg = s.errCommit;
            render();
            return;
          }
          state.errorMsg = "";
          state.submitTime = getHKTTimestamp();
          state.status = "待HR初審";
          state.hrResult = "";
          state.step = 2;
          render();
          scrollToSim();
        }
      })
    ]));

    root.replaceChildren.apply(root, nodes);
  }

  function renderStep2() {
    const s = I18N.sim[state.lang];
    const f = state.form;
    const valNum = Number(f.estimatedValue || 0);
    const valStr = fmtHKD(valNum);
    const isHighValue = valNum >= 2000;

    const attachPayload = JSON.stringify([{
      name: f.attachmentName,
      size: Number(f.attachmentSize) || 0
    }]);

    const nodes = [
      el("div", { className: "sim-header-row" }, [
        el("h3", { text: s.s2Title }),
        el("span", { className: "role-badge", text: state.caseId + " | " + getStatusLabel(state.status) })
      ]),
      el("div", { className: "telemetry-box" }, [
        el("div", { className: "telemetry-head", text: s.s2TelHead }),
        el("div", null, [
          "1. POST _api/lists/getByTitle('Demo_Gift_Declarations')/items(" + state.itemId + ")/breakroleinheritance(copyRoleAssignments=false, clearSubscopes=true) ➔ ",
          el("strong", { text: "200 OK (ISO 27001 RLS Active)" })
        ]),
        el("div", null, [
          "2. Parse_JSON Attachment Schema ➔ ",
          el("code", { text: attachPayload }),
          " ➔ ",
          el("strong", { text: "Archived to SharePoint List" })
        ])
      ]),
      el("div", {
        className: isHighValue ? "alert-box alert-warn" : "alert-box alert-info",
        text: (isHighValue ? "⚠️ " : "ℹ️ ") + tpl(isHighValue ? s.s2HighAlert : s.s2StdAlert, { val: valStr })
      }),
      makeFactGrid([
        [s.fkDecl, f.declarantName + " (" + getDeptLabel(f.department) + ")"],
        [s.fkProv, f.providerNameTitle],
        [s.fkOrg, f.providerCompany],
        [s.fkRel, f.relationship],
        [s.fkGift, f.giftDetails],
        [s.fkVal, valStr]
      ])
    ];

    if (state.hrResult === "Reject") {
      nodes.push(
        el("div", {
          className: "alert-box alert-fail",
          text: "❌ " + tpl(s.s2RejectBanner, { time: state.hrTime, email: f.declarantEmail })
        }),
        el("div", { className: "action-bar" }, [
          el("button", {
            type: "button",
            className: "btn-primary",
            text: s.btnAmend,
            onClick: function () {
              state.step = 1;
              state.hrResult = "";
              render();
            }
          })
        ])
      );
    } else {
      nodes.push(
        makeField(s.s2HrLabel, el("textarea", {
          className: "sim-textarea",
          id: "fHrComments",
          placeholder: s.s2HrPlaceholder,
          value: state.hrComments,
          onInput: function (e) { state.hrComments = e.target.value; }
        })),
        el("div", { className: "action-bar" }, [
          el("button", {
            type: "button",
            className: "btn-secondary",
            text: s.btnBackA,
            onClick: function () { state.step = 1; render(); }
          }),
          el("div", { className: "btn-group" }, [
            el("button", {
              type: "button",
              className: "btn-danger",
              text: s.btnReject,
              onClick: function () {
                state.hrResult = "Reject";
                state.hrTime = getHKTTimestamp();
                state.status = "HR退回申報";
                render();
              }
            }),
            el("button", {
              type: "button",
              className: "btn-success",
              text: s.btnApprove,
              onClick: function () {
                state.hrResult = "Approve";
                state.hrTime = getHKTTimestamp();
                state.status = "待管理層批核";
                state.step = 3;
                render();
                scrollToSim();
              }
            })
          ])
        ])
      );
    }

    root.replaceChildren.apply(root, nodes);
  }

  function renderStep3() {
    const s = I18N.sim[state.lang];
    const f = state.form;

    const decSelect = el("select", {
      className: "sim-select",
      id: "fMdDec",
      onChange: function (e) { state.mdDecision = e.target.value; }
    }, I18N.disposalOptions.map(function (opt) {
      return el("option", { value: opt.val, selected: state.mdDecision === opt.val, text: opt[state.lang] });
    }));

    const nodes = [
      el("div", { className: "sim-header-row" }, [
        el("h3", { text: s.s3Title }),
        el("span", { className: "role-badge", text: state.caseId + " | " + getStatusLabel(state.status) })
      ]),
      el("div", { className: "adaptive-card" }, [
        el("div", { className: "ac-header" }, [
          el("span", { className: "ac-title", text: s.acTitle }),
          el("span", { className: "ac-badge", text: "Adaptive Card v1.4 • Input.ChoiceSet" })
        ]),
        makeFactGrid([
          [s.fkCase, state.caseId],
          [s.fkDecl, f.declarantName + " (" + getDeptLabel(f.department) + ")"],
          [s.fkGift, f.giftDetails + " (" + fmtHKD(f.estimatedValue) + ")"],
          [s.fkHr, state.hrComments || s.defaultHrFallback]
        ]),
        makeField(s.s3DecLabel, decSelect, "mb-12"),
        makeField(s.s3RemLabel, el("textarea", {
          className: "sim-textarea",
          id: "fMdComments",
          placeholder: s.s3RemPlaceholder,
          value: state.mdComments,
          onInput: function (e) { state.mdComments = e.target.value; }
        })),
        el("div", { className: "action-bar mt-14" }, [
          el("button", {
            type: "button",
            className: "btn-secondary",
            text: s.btnBackB,
            onClick: function () {
              state.step = 2;
              state.status = "待HR初審";
              state.hrResult = "";
              render();
            }
          }),
          el("button", {
            type: "button",
            className: "btn-primary",
            text: s.btnSubmitC,
            onClick: function () {
              state.mdTime = getHKTTimestamp();
              state.status = "待HR執行處置";
              state.hrArchived = false;
              state.ackDone = false;
              state.disposalLog = tpl(s.defaultDisposalLog, { dir: getDisposalLabel(state.mdDecision) });
              state.step = 4;
              render();
              scrollToSim();
            }
          })
        ])
      ])
    ];

    root.replaceChildren.apply(root, nodes);
  }

  function renderStep4() {
    const s = I18N.sim[state.lang];
    const gateActive = state.hrArchived && !state.ackDone;
    const gateLocked = state.hrArchived && state.ackDone;
    const receiptFile = state.caseId + "_Audit_Receipt.txt";
    const dirLabel = getDisposalLabel(state.mdDecision);

    const nodes = [
      el("div", { className: "sim-header-row" }, [
        el("h3", { text: s.s4Title }),
        el("span", { className: "role-badge", text: state.caseId + " | " + getStatusLabel(state.status) })
      ]),
      el("div", {
        className: "alert-box alert-info",
        text: "📋 " + tpl(s.s4DirBanner, { dir: dirLabel, time: state.mdTime })
      }),
      el("div", { className: "q-section-title mt-0", text: s.s4Sub1 })
    ];

    if (!state.hrArchived) {
      nodes.push(
        makeField(s.s4LogLabel, el("textarea", {
          className: "sim-textarea",
          id: "fDispLog",
          value: state.disposalLog,
          onInput: function (e) { state.disposalLog = e.target.value; }
        }), "mb-12"),
        el("button", {
          type: "button",
          className: "btn-primary full",
          text: s.btnArchive,
          onClick: function () {
            state.hrArchived = true;
            state.hrArchiveTime = getHKTTimestamp();
            state.status = "已完成歸檔";
            render();
          }
        })
      );
    } else {
      nodes.push(el("div", {
        className: "alert-box alert-pass",
        text: "✅ " + tpl(s.s4ArchivedBanner, { time: state.hrArchiveTime })
      }));
    }

    const gateSpan = gateActive
      ? el("span", { className: "gate-open", text: s.s4GateOpen })
      : gateLocked
        ? el("span", { className: "gate-locked", text: s.s4GateLocked })
        : el("span", { className: "gate-standby", text: s.s4GateStandby });

    nodes.push(el("div", { className: "telemetry-box" }, [
      el("div", { className: "telemetry-head", text: s.s4GateHead }),
      el("div", null, [
        "Formula: ",
        el("code", { text: "@and(equals(Status, '已完成歸檔'), not(equals(DeclarantAckStatus, '申報人已確認')))" })
      ]),
      el("div", null, ["State: ", gateSpan])
    ]));

    if (gateActive) {
      nodes.push(
        el("div", { className: "q-section-title", text: s.s4Sub2 }),
        el("div", { className: "adaptive-card closure-card" }, [
          el("p", {
            className: "ac-body-text",
            text: tpl(s.s4AckPrompt, { caseId: state.caseId, dir: dirLabel, log: state.disposalLog })
          }),
          el("button", {
            type: "button",
            className: "btn-success full",
            text: s.btnAck,
            onClick: function () {
              state.ackDone = true;
              state.ackTime = getHKTTimestamp();
              render();
            }
          })
        ])
      );
    }

    if (gateLocked) {
      nodes.push(
        el("div", {
          className: "alert-box alert-pass",
          text: "🎉 " + tpl(s.s4DoneBanner, { time: state.ackTime })
        }),
        el("div", { className: "audit-preview" }, [
          el("div", { className: "audit-top-right" }, [
            el("div", { text: s.auditTop1 }),
            el("div", { text: tpl(s.auditTop2, { caseId: state.caseId }) })
          ]),
          el("div", { className: "audit-doc-title", text: s.auditTitle }),
          el("div", { className: "audit-sec-head", text: s.auditTimeline }),
          el("div", { text: s.tlA + state.submitTime + " (" + state.form.declarantName + ")" }),
          el("div", { text: s.tlB + state.hrTime + " (Approve)" }),
          el("div", { text: s.tlC + state.mdTime + " (" + dirLabel + ")" }),
          el("div", { text: s.tlD1 + state.hrArchiveTime }),
          el("div", null, [s.tlD2, el("strong", { text: state.ackTime })]),
          el("div", { className: "audit-sec-head", text: s.auditLogHead }),
          el("div", { text: state.disposalLog })
        ]),
        el("button", {
          type: "button",
          className: "btn-secondary full",
          text: tpl(s.btnDownload, { file: receiptFile }),
          onClick: function () {
            triggerBlobDownload(receiptFile, buildAuditReceiptText());
          }
        })
      );
    }

    nodes.push(el("div", { className: "action-bar" }, [
      el("button", {
        type: "button",
        className: "btn-secondary",
        text: s.btnReset,
        onClick: function () {
          state = buildCaseState(state.caseKey, state.lang);
          render();
          scrollToSim();
        }
      })
    ]));

    root.replaceChildren.apply(root, nodes);
  }

  function render() {
    applyStaticI18n();
    updateStepper();
    if (state.step === 1) renderStep1();
    else if (state.step === 2) renderStep2();
    else if (state.step === 3) renderStep3();
    else renderStep4();
  }

  // 切換語言時保留使用者進度，並同步更新預設示範欄位與網址參數
  langBtn.addEventListener("click", function () {
    const prevLang = state.lang;
    const nextLang = prevLang === "zh" ? "en" : "zh";
    const preset = I18N.cases[state.caseKey];

    if (preset) {
      const prevDef = preset[prevLang];
      const nextDef = preset[nextLang];
      Object.keys(state.form).forEach(function (k) {
        if (typeof state.form[k] === "string" && state.form[k] === prevDef[k]) {
          state.form[k] = nextDef[k];
        }
      });
      if (state.hrComments === prevDef.defaultHrComments) {
        state.hrComments = nextDef.defaultHrComments;
      }
      const prevLog = tpl(I18N.sim[prevLang].defaultDisposalLog, {
        dir: I18N.disposalOptions.find(function (d) { return d.val === state.mdDecision; })[prevLang]
      });
      if (state.disposalLog === prevLog) {
        state.disposalLog = tpl(I18N.sim[nextLang].defaultDisposalLog, {
          dir: I18N.disposalOptions.find(function (d) { return d.val === state.mdDecision; })[nextLang]
        });
      }
    }

    state.lang = nextLang;
    syncUrlParams(state.lang, state.caseKey);
    render();
  });

  syncUrlParams(state.lang, state.caseKey);
  render();
})();
