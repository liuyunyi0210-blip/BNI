"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { CHAPTERS, GUEST_CHAPTER, canonicalChapter, chapterLabel, isGuestChapter } from "../lib/constants";
import { readDeviceEditToken, writeDeviceEditToken } from "../lib/device-bind";
import { packWant } from "../lib/want";
import { ChainSelect } from "./ChainSelect";
import { RoleSelect } from "./RoleSelect";

const ME_KEY = "bni-match-me-v1";

type Receipt = {
  ok: true;
  name: string;
  chapter: string;
  appliedDirect: boolean;
  updatesExisting: boolean;
} | {
  ok: false;
  message: string;
};

const empty = {
  name: "",
  chapter: "大芯",
  role: "",
  company: "",
  industry: "",
  chain: "",
  have: "",
  wantNetwork: "",
  wantClients: "",
};

export function RegisterForm() {
  const [form, setForm] = useState(empty);
  const [editToken, setEditToken] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [honeypot, setHoneypot] = useState("");
  const [formStartedAt] = useState(() => Date.now());
  const guest = isGuestChapter(form.chapter);
  const service = form.have || form.industry;

  useEffect(() => {
    fetch("/api/host", { credentials: "same-origin" }).catch(() => {});
    try {
      const token = readDeviceEditToken();
      if (token) setEditToken(token);
      const me = JSON.parse(localStorage.getItem(ME_KEY) || "null");
      if (me && typeof me === "object") {
        setForm((prev) => ({
          ...prev,
          name: typeof me.name === "string" ? me.name : prev.name,
          chapter: typeof me.chapter === "string" ? me.chapter : prev.chapter,
        }));
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (busy || receipt) {
      if (!busy) dialog.setAttribute("closedby", "any");
      else dialog.removeAttribute("closedby");
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [busy, receipt]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setReceipt(null);
    if (guest) {
      if (!form.company.trim()) {
        setReceipt({ ok: false, message: "請填公司" });
        setBusy(false);
        return;
      }
      if (!service.trim()) {
        setReceipt({ ok: false, message: "請填服務" });
        setBusy(false);
        return;
      }
    }
    const want = guest ? "" : packWant(form.wantNetwork, form.wantClients);
    if (!guest && !want) {
      setReceipt({ ok: false, message: "請至少填「業務人脈」或「目標客戶」其中一項" });
      setBusy(false);
      return;
    }
    const age = Date.now() - formStartedAt;
    if (age > 6 * 60 * 60 * 1000) {
      setReceipt({ ok: false, message: "這頁開太久了，請重新整理後再送一次。" });
      setBusy(false);
      return;
    }
    if (age < 2500) {
      await new Promise((resolve) => setTimeout(resolve, 2500 - age + 80));
    }
    try {
      const res = await fetch("/api/members/self", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          chapter: form.chapter,
          role: guest ? "" : form.role,
          company: form.company,
          industry: guest ? service : form.industry,
          chain: guest ? "" : form.chain,
          have: guest ? service : form.have,
          want,
          editToken: editToken || undefined,
          website: honeypot,
          formStartedAt,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setReceipt({ ok: false, message: data.error || "沒有送出，請再按一次。" });
        return;
      }
      const name = String(data.member?.name || form.name);
      const chapter = String(data.member?.chapter || form.chapter);
      setReceipt({
        ok: true,
        name,
        chapter,
        appliedDirect: Boolean(data.appliedDirect),
        updatesExisting: Boolean(data.updatesExisting),
      });
      try {
        if (data.editToken) {
          writeDeviceEditToken(data.editToken);
          setEditToken(data.editToken);
        }
        localStorage.setItem(ME_KEY, JSON.stringify({ name, chapter }));
      } catch {
        /* ignore */
      }
    } catch {
      setReceipt({ ok: false, message: "沒有送出。網路中斷，請再按一次。" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <p className="eyebrow">訪客</p>
      <h2 className="heading heading-sm">登錄我的媒合資料</h2>
      <p className="hint">
        {guest
          ? "來賓只要填姓名、公司與服務。按下送出後會跳出訊息窗，寫明已送出或沒有送出。送出後記為已報名，型錄會立刻看到你；要進現場分組，還得等主辦在現場報到勾選。"
          : "不必登入。按下送出後會跳出訊息窗，寫明已送出或沒有送出。送出後記為已報名，型錄會立刻看到你；要進現場分組，還得等主辦在現場報到勾選。原本就在正式名單裡的人，更新名片要等主辦核准。"}
      </p>
      <form className="form grid two" onSubmit={onSubmit}>
        <label className="hp" aria-hidden="true">
          網站
          <input
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </label>
        <label className="field">
          姓名*
          <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="field">
          分會*
          <select className="select"
            value={form.chapter}
            onChange={(e) => setForm({ ...form, chapter: e.target.value })}
            required
          >
            {CHAPTERS.map((name) => (
              <option key={name} value={name}>
                {chapterLabel(name)}
              </option>
            ))}
            <option value={GUEST_CHAPTER}>{GUEST_CHAPTER}</option>
          </select>
        </label>
        {guest ? null : (
          <label className="field">
            幹部職務（選填）
            <RoleSelect value={form.role} onChange={(role) => setForm({ ...form, role })} />
          </label>
        )}
        <label className="field">
          {guest ? "公司*" : "公司"}
          <input
            className="input"
            required={guest}
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
          />
        </label>
        {guest ? (
          <label className="field" style={{ gridColumn: "1 / -1" }}>
            服務*
            <input
              className="input"
              required
              value={service}
              onChange={(e) => setForm({ ...form, have: e.target.value, industry: e.target.value })}
              placeholder="例如：室內設計、企業貸款"
            />
          </label>
        ) : (
          <>
            <label className="field" style={{ gridColumn: "1 / -1" }}>
              行業別
              <input className="input" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
            </label>
            <ChainSelect value={form.chain} onChange={(chain) => setForm({ ...form, chain })} />
            <label className="field" style={{ gridColumn: "1 / -1" }}>
              我有的資源*
              <textarea className="input"
                required
                value={form.have}
                onChange={(e) => setForm({ ...form, have: e.target.value })}
                placeholder="例如：能介紹裝修案源、企業系統導入經驗"
              />
              <span className="field-hint">請填寫你的BNI第二表：GAINS的人脈資源</span>
            </label>
            <div className="want-pair">
              <label className="field">
                想要的資源 · 業務人脈
                <textarea className="input"
                  value={form.wantNetwork}
                  onChange={(e) => setForm({ ...form, wantNetwork: e.target.value })}
                  placeholder="想認識哪些同行／合作夥伴"
                />
                <span className="field-hint">請填寫你的BNI第三表：業務人脈圈之內容</span>
              </label>
              <label className="field">
                想要的資源 · 目標客戶
                <textarea className="input"
                  value={form.wantClients}
                  onChange={(e) => setForm({ ...form, wantClients: e.target.value })}
                  placeholder="想接觸哪類客戶或案源"
                />
                <span className="field-hint">請填寫你的BNI第四表：十大客戶表之內容</span>
              </label>
            </div>
            <section className="well want-help" style={{ gridColumn: "1 / -1" }}>
              <strong>怎麼填？</strong>
              <ul>
                <li>
                  <strong>我有的資源</strong>：請填寫你的BNI第二表：GAINS的人脈資源
                </li>
                <li>
                  <strong>業務人脈</strong>：請填寫你的BNI第三表：業務人脈圈之內容
                </li>
                <li>
                  <strong>目標客戶</strong>：請填寫你的BNI第四表：十大客戶表之內容
                </li>
              </ul>
            </section>
            <p className="hint" style={{ gridColumn: "1 / -1", marginTop: -4 }}>
              「業務人脈」與「目標客戶」至少填一項。
            </p>
          </>
        )}
        <div className="actions" style={{ gridColumn: "1 / -1" }}>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? "送出中…" : receipt?.ok ? "已送出，可再改後重送" : receipt ? "再送一次" : "送出媒合資料"}
          </button>
          <a className="btn" href="/match/match.html#member">
            打開媒合會員頁
          </a>
        </div>
      </form>
      <dialog
        ref={dialogRef}
        className="dialog dialog-sm submit-dialog"
        aria-labelledby="submit-dialog-title"
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <header className="dialog-header">
          <h3 id="submit-dialog-title" className="dialog-title">
            {busy ? "正在送出" : receipt?.ok ? "已送出" : "沒有送出"}
          </h3>
        </header>
        <div className="dialog-body">
          {busy ? (
            <p>請留在這頁。送到了，這個視窗會改成「已送出」。</p>
          ) : receipt?.ok ? (
            <>
              <p>
                <strong>{receipt.name}</strong>
                {receipt.chapter ? ` · ${canonicalChapter(receipt.chapter)}` : ""}
              </p>
              <p>
                {receipt.updatesExisting
                  ? "更新已送到主辦。核准前，型錄上仍是原來的資料。"
                  : "已送出，並記為已報名。型錄會立刻看到你。現場分組要等主辦報到後才會帶入。"}
              </p>
              <p>請留在這支手機，並在現場向主辦報到。主持只會把已報到的人分組；完成後回到首頁就會看到你的組別。</p>
            </>
          ) : (
            <p>{receipt?.message || "請再按一次送出。"}</p>
          )}
        </div>
        {busy ? null : (
          <footer className="dialog-footer">
            <button
              type="button"
              className="btn"
              onClick={() => dialogRef.current?.close()}
            >
              {receipt?.ok ? "知道了" : "回到表單"}
            </button>
            {receipt?.ok && !receipt.updatesExisting ? (
              <a
                className="btn btn-primary"
                href={`/?chapter=${encodeURIComponent(receipt.chapter)}&q=${encodeURIComponent(receipt.name)}#directory-title`}
              >
                打開型錄核對
              </a>
            ) : null}
          </footer>
        )}
      </dialog>
    </section>
  );
}
