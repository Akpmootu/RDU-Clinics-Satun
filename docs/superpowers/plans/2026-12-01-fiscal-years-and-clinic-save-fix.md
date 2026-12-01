# Fiscal Years Management + Clinic Save Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** แก้บันทึกผลประเมินไม่สำเร็จ และให้แอดมินเพิ่ม/เลือกปีงบประมาณได้ โดยผลประเมินแต่ละปีแยกกัน ไม่เขียนทับปีก่อน

**Architecture:** Google Sheet เดิมเป็นฐานข้อมูล ชีต `AssessmentPeriods` เป็นแหล่งรายการปีงบประมาณ ชีต `Assessments` เก็บ 1 แถวต่อ (clinicId, fiscalYear) API อ่าน/เขียนตามปีที่เลือกอย่างชัดเจน UI มีตัวเลือกปีและปุ่มเพิ่มปีสำหรับแอดมิน

**Tech Stack:** React 19 + Vite + Tailwind 4, Express บน Vercel (`api/index.ts` → `src/server/app.ts`), Google Sheets API ผ่าน service account, Vitest + node:test

**Spec:** คำขอผู้ใช้ในช่อง Web Dev Studio วันที่ 2026-12-01 (ภาพหน้าจอ 3 ภาพ) และผลวิเคราะห์ด้านล่าง

## Facts (ตรวจแล้ว 2026-12-01)

- `/api/google-sheet` บน production อ่านจาก Google Sheets API (`source: google-sheets-api`) ได้ 95 คลินิก
- clinicId ทั้ง 95 รายเป็นรูป `STN-<อำเภอภาษาไทย>-<ลำดับ>` เช่น `STN-เมือง-2` แต่ `validateClinicId` (`src/server/googleSheets.ts:519-523`) รับเฉพาะ `[A-Za-z0-9_-]` → PATCH/DELETE ทุกรายล้มด้วย `INVALID_CLINIC_ID` ไม่ใช่เฉพาะรายในภาพ
- `AssessmentPeriods` มีปี 2567–2571 อยู่แล้ว (ปี 2570 = 2026-10-01..2027-09-30 คือปีปัจจุบัน) แต่ไม่มี UI ใช้งาน
- ผลประเมินทุกรายมีเฉพาะปี 2569; `mergeClinicData` (`googleSheets.ts:352-391`) ถ้าไม่มีผลของปีที่ active จะ fallback ไปแสดงปีล่าสุดที่มี → หน้าเว็บแสดง 2569 ทั้งที่ปีปัจจุบันคือ 2570
- `updateClinic` (`googleSheets.ts:717-742`) บังคับใช้ `before.fiscalYear` → ถ้าแก้แค่ regex แล้วติ๊ก "รอประเมิน" จะ **เขียนทับผลปี 2569** ของคลินิกนั้น (ข้อมูลปีที่แล้วหาย)
- `ProvincialKpiHeader.tsx:136` และ `ClinicEditorModal.tsx:25,198` hard-code `2569`
- Client ส่ง clinicId ผ่าน `encodeURIComponent` แล้ว (`src/services/api.ts:232,241`)

## Global Constraints

- ห้ามเปลี่ยน/ย้าย clinicId เดิมในชีต (Assessments อ้างอิงอยู่)
- ห้ามแก้หรือลบแถวผลประเมินของปีอื่นเมื่อบันทึกปีหนึ่ง
- ปีงบประมาณ พ.ศ. ช่วง 2560–2700; startDate = `${ปี-544}-10-01`, endDate = `${ปี-543}-09-30`; label = `รอบประเมินปีงบประมาณ ${ปี}`
- เฉพาะ active admin (`requireActiveAdmin`) เขียนได้; ทุกการเขียนผ่าน `withMutationLock` และบันทึก AuditLogs
- ข้อความ UI ภาษาไทย; รองรับมือถือ คีย์บอร์ด และ reduced motion

## Review Focus

1. clinicId ภาษาไทยที่มีสระบน/ล่าง (`\p{M}`) ต้องผ่าน; `/`, ช่องว่าง, `..`, `<` ต้องไม่ผ่าน
2. บันทึกปี 2570 ของคลินิกที่มีผล 2569 → ได้แถวใหม่ ปี 2569 ไม่เปลี่ยน
3. เพิ่มปีซ้ำ / ปีนอกช่วง → 409 / 400
4. Cache `s-maxage=60` ต้องแยกตาม query `fiscalYear`
5. ผู้ใช้ทั่วไป (ไม่ใช่แอดมิน) ไม่เห็นปุ่มเพิ่มปีและเรียก API ไม่ได้

## File Structure

- Modify `src/server/googleSheets.ts` — regex clinicId, merge ตามปีแบบเคร่งครัด, `createFiscalYear`, `updateClinic` รับปีเป้าหมาย
- Modify `src/server/app.ts` — `GET /api/google-sheet?fiscalYear=`, `POST /api/fiscal-years`
- Modify `src/server/googleSheets.test.ts`, `src/server/app.test.ts`
- Modify `src/types.ts` — `AssessmentPeriod`, `Clinic.previousAssessment?`
- Modify `src/services/api.ts` — `fetchFromGoogleSheet(id, fiscalYear?)`, `createFiscalYearApi`
- Create `src/components/FiscalYearSelector.tsx` (+ test) — dropdown ปี + ปุ่ม "เพิ่มปีงบประมาณ" (admin) + modal
- Modify `src/App.tsx`, `ProvincialKpiHeader.tsx`, `ClinicEditorModal.tsx`

---

### Task 1: แก้ clinicId ให้รองรับภาษาไทย (hotfix ปลอดภัยเมื่อรวมกับ Task 2)

**Files:** `src/server/googleSheets.ts:519-523`, `src/server/googleSheets.test.ts`

- [ ] เขียนเทสต์ที่ล้ม: `validateClinicId` (export ไว้สำหรับเทสต์) รับ `STN-เมือง-2`, `STN-ควนโดน-10`, `STN-ท่าแพ-1`; ปฏิเสธ `a/b`, `x y`, `../x`, `<s>`, `ab`
- [ ] รันเทสต์ `npm run test:server` → ล้ม
- [ ] เปลี่ยน regex เป็น `/^[\p{L}\p{M}\p{N}_-]{3,100}$/u` และข้อความ error เป็น `clinicId ต้องประกอบด้วยตัวอักษร ตัวเลข _ หรือ - เท่านั้น`
- [ ] รันเทสต์ → ผ่าน; commit

### Task 2: ผลประเมินแยกตามปี (ไม่ fallback, ไม่เขียนทับ)

**Files:** `src/server/googleSheets.ts`, `src/server/googleSheets.test.ts`, `src/types.ts`

Interface:
```ts
export function mergeClinicData(registry, assessments, periods = [], fiscalYear?: number): GoogleSheetClinic[]
// fiscalYear ไม่ระบุ → ใช้ selectedFiscalYear() (ปีที่ active วันนี้)
// ไม่มีผลของปีนั้น → assessmentStatus 'ยังไม่ประเมิน', level null, pass 'รอการประเมิน', fiscalYear = ปีนั้น
// previousAssessment?: { fiscalYear, assessmentStatus, assessmentLevel, passCriteria } = ผลปีล่าสุดที่ < fiscalYear
// version ต้องคำนวณจาก (clinic + assessment ของปีนั้น)
```
`updateClinic(clinicId, input, actor)` — `input.fiscalYear` จำเป็น ต้องมีใน AssessmentPeriods; หา `before` ด้วย `mergeClinicData([record], assessments, periods, input.fiscalYear)`; upsert เฉพาะแถว (clinicId, fiscalYear); ลบ error `IMMUTABLE_FISCAL_YEAR`; ปีไม่มีใน periods → 400 `FISCAL_YEAR_NOT_FOUND`

- [ ] เทสต์ล้ม: (a) merge ปี 2570 ของคลินิกที่มีแค่ 2569 → 'ยังไม่ประเมิน' + previousAssessment.fiscalYear 2569; (b) updateClinic ปี 2570 → appendCells แถวใหม่ และไม่มี updateCells ที่แถว 2569 (mock googleRequest ตามแบบเทสต์เดิม)
- [ ] Implement; รันเทสต์ทั้งหมดผ่าน; commit

### Task 3: API ปีงบประมาณ

**Files:** `src/server/googleSheets.ts`, `src/server/app.ts`, `src/server/app.test.ts`

Interface:
```ts
export async function createFiscalYear(input: { fiscalYear: number; targetPercentage?: number }, actor: string): Promise<GoogleSheetAssessmentPeriod>
// lock key 'fiscal-year'; ปีซ้ำ → 409 FISCAL_YEAR_EXISTS; นอก 2560–2700 → 400; target 0–100 ค่าเริ่ม = target ปีล่าสุด หรือ 25
// append แถวใน AssessmentPeriods ตามลำดับคอลัมน์ header เดิม + AuditLogs action 'CREATE_FISCAL_YEAR'
```
- `GET /api/google-sheet?fiscalYear=2570` → ส่งต่อให้ load/merge; response มี `assessmentPeriods` และ `selectedFiscalYear`
- `POST /api/fiscal-years` → `requireActiveAdmin`, 201 `{ status:'success', period }`

- [ ] เทสต์ล้ม: admin สร้าง 2572 ได้ 201; ซ้ำ 409; non-admin 401/403; GET ส่ง selectedFiscalYear
- [ ] Implement; ผ่าน; commit

### Task 4: UI ตัวเลือกปี + เพิ่มปี (admin)

**Files:** Create `src/components/FiscalYearSelector.tsx` + `.test.tsx`; modify `App.tsx`, `ProvincialKpiHeader.tsx`, `ClinicEditorModal.tsx`, `src/services/api.ts`

Design:
- Selector อยู่ใน pill หัว hero แทนข้อความ "ปีงบประมาณ 2569" (ใช้ `<select>` native เพื่อคีย์บอร์ด/มือถือ) จำปีที่เลือกใน URL `?fy=2570`
- แอดมินเห็นปุ่มรอง "+ เพิ่มปีงบประมาณ" ข้าง selector → modal: ช่องปี (ค่าเริ่ม = ปีมากสุด+1), เป้าหมาย %, แสดงช่วงวันที่คำนวณอัตโนมัติแบบอ่านอย่างเดียว, ปุ่มบันทึก/ยกเลิก; สำเร็จ → toast + สลับไปปีใหม่
- Editor: ช่องปีแสดง "บันทึกผลของปีงบประมาณ {ปีที่เลือก}" อ่านอย่างเดียว ใต้ส่วนผลประเมินแสดง "ผลปี {prev}: ระดับ X — ผ่าน/ไม่ผ่าน" เมื่อมี previousAssessment
- Motion: modal ใช้ pattern เปิด/ปิดเดิมของโปรเจกต์ (`motion`), ปิดเมื่อ `prefers-reduced-motion`

- [ ] เทสต์ล้ม: selector แสดงปีจาก periods; ปุ่มเพิ่มปีแสดงเฉพาะ admin; modal ส่ง `createFiscalYearApi({fiscalYear:2572,targetPercentage:25})`; editor ส่ง `fiscalYear` = ปีที่เลือก
- [ ] Implement; `npm run lint && npm run build && npm test` ผ่าน; commit

### Task 5: ตรวจจริงบน Preview ก่อน merge

- [ ] เปิด PR → Vercel preview; ล็อกอินแอดมิน ทดสอบ: แก้คลินิกนายแพทย์ธีระ ปี 2570 เป็น "รอประเมิน" → สำเร็จ, สลับไป 2569 ยังเป็น "ระดับ 2 ผ่าน"; เพิ่มปี 2572; มือถือ 390px + คีย์บอร์ด
- [ ] ตรวจในชีต: Assessments มีแถว 2570 ใหม่, แถว 2569 เดิมไม่เปลี่ยน, AuditLogs มีบันทึก
- [ ] หมายเหตุ: preview ใช้ชีตเดียวกับ production (ไม่มีชีตทดสอบแยก) — ทดสอบด้วยคลินิกเดียวและคืนค่าเมื่อเสร็จ หรือตั้ง `CLINIC_SPREADSHEET_ID` ของ Preview ชี้ไปสำเนาชีต (แนะนำ)

## Open decisions (ให้ผู้ใช้ยืนยัน)

1. ค่าเริ่มเมื่อเปิดเว็บ = ปีงบที่อยู่ในช่วงวันนี้ (ตอนนี้ 2570 → ทุกคลินิกจะขึ้น "ยังไม่ประเมิน" จนกว่าจะบันทึก) — แนะนำ; หรือเปิดที่ปีล่าสุดที่มีผล (2569)
2. ลบ/แก้ไขปีงบประมาณจาก UI — ไม่รวมในรอบนี้ (YAGNI) แก้ในชีตได้
