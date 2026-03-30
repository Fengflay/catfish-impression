// 綠界 ECPay 工具函式

import { timingSafeEqual } from 'hono/utils/buffer'

/**
 * 產生綠界 CheckMacValue (SHA256)
 * 參照綠界技術文件：https://developers.ecpay.com.tw/?p=2902
 */
export async function generateCheckMacValue(params, hashKey, hashIV) {
  // 1. 參數按 key 排序 (A-Z, case-insensitive)
  const sorted = Object.keys(params)
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
    .filter((key) => key !== 'CheckMacValue')
    .map((key) => `${key}=${params[key]}`)
    .join('&')

  // 2. 前後加上 HashKey/HashIV
  const raw = `HashKey=${hashKey}&${sorted}&HashIV=${hashIV}`

  // 3. URL encode (小寫) 並轉換特殊字元
  const encoded = ecpayUrlEncode(raw)

  // 4. SHA-256 雜湊後轉大寫
  const msgBuffer = new TextEncoder().encode(encoded)
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
}

/**
 * 驗證綠界回傳的 CheckMacValue
 */
export async function verifyCheckMacValue(params, hashKey, hashIV) {
  const receivedMac = String(params.CheckMacValue || '').toUpperCase()
  if (!receivedMac) return false

  const computed = await generateCheckMacValue(params, hashKey, hashIV)
  return timingSafeEqual(receivedMac, computed)
}

/**
 * 綠界專用 URL encode
 * 依照 .NET UrlEncode 規則：先 encodeURIComponent，再替換特殊字元
 */
function ecpayUrlEncode(str) {
  let encoded = encodeURIComponent(str).toLowerCase()
  encoded = encoded.replace(/%20/g, '+')
  encoded = encoded.replace(/~/g, '%7e')
  encoded = encoded.replace(/'/g, '%27')
  // 綠界要求的特殊字元替換
  encoded = encoded.replace(/%2d/g, '-')
  encoded = encoded.replace(/%5f/g, '_')
  encoded = encoded.replace(/%2e/g, '.')
  encoded = encoded.replace(/%21/g, '!')
  encoded = encoded.replace(/%2a/g, '*')
  encoded = encoded.replace(/%28/g, '(')
  encoded = encoded.replace(/%29/g, ')')
  encoded = encoded.replace(/%20/g, '+')
  return encoded
}

/**
 * 建立綠界訂單所需的完整參數
 */
export function buildECPayOrderParams({
  merchantTradeNo,
  totalAmount,
  tradeDesc,
  itemName,
  returnURL,
  orderResultURL,
  clientBackURL,
  customField1,
  merchantID,
}) {
  const now = new Date()
  const merchantTradeDate = formatDate(now)

  return {
    MerchantID: merchantID,
    MerchantTradeNo: merchantTradeNo,
    MerchantTradeDate: merchantTradeDate,
    PaymentType: 'aio',
    TotalAmount: String(totalAmount),
    TradeDesc: tradeDesc,
    ItemName: itemName,
    ReturnURL: returnURL,
    OrderResultURL: orderResultURL,
    ClientBackURL: clientBackURL,
    NeedExtraPaidInfo: 'Y',
    CustomField1: customField1,
    ChoosePayment: 'Credit',
    EncryptType: '1',
  }
}

export function createMerchantTradeNo(prefix = 'CF') {
  const timestamp = Date.now().toString(36).toUpperCase()
  const random = crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
  return `${prefix}${timestamp}${random}`.slice(0, 20)
}

/**
 * 產生綠界付款表單 HTML（自動送出）
 */
export function buildECPayFormHTML(params, checkMacValue, actionURL) {
  const fields = Object.entries({ ...params, CheckMacValue: checkMacValue })
    .map(([k, v]) => `<input type="hidden" name="${escapeHtml(k)}" value="${escapeHtml(v)}">`)
    .join('\n')

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>正在前往綠界付款...</title></head>
<body>
<form id="ecpay-form" method="post" action="${escapeHtml(actionURL)}">
${fields}
</form>
<script>document.getElementById('ecpay-form').submit();</script>
</body></html>`
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function formatDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const h = String(date.getHours()).padStart(2, '0')
  const mi = String(date.getMinutes()).padStart(2, '0')
  const s = String(date.getSeconds()).padStart(2, '0')
  return `${y}/${m}/${d} ${h}:${mi}:${s}`
}
