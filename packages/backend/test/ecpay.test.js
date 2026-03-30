import test from 'node:test'
import assert from 'node:assert/strict'
import vectors from '/tmp/ecpay-api-skill/test-vectors/checkmacvalue.json' with { type: 'json' }

import {
  generateCheckMacValue,
  buildECPayOrderParams,
} from '../src/lib/ecpay.js'

test('generateCheckMacValue matches official vectors for apostrophe and tilde', async () => {
  const specialVectors = vectors.vectors.filter(({ name }) => (
    name.includes("特殊字元 '") || name.includes('特殊字元 ~')
  ))

  for (const vector of specialVectors) {
    const actual = await generateCheckMacValue(
      vector.params,
      vector.hashKey,
      vector.hashIV
    )

    assert.equal(actual, vector.expected, vector.name)
  }
})

test('buildECPayOrderParams includes dedicated return URLs and callback fields', () => {
  const params = buildECPayOrderParams({
    merchantID: '3002607',
    merchantTradeNo: 'CFTEST000000000001',
    totalAmount: 199,
    tradeDesc: 'CatfishMembership',
    itemName: 'Catfish Premium Membership',
    returnURL: 'https://api.example.com/api/payment/ecpay-callback',
    orderResultURL: 'https://api.example.com/api/payment/ecpay-return',
    clientBackURL: 'https://app.example.com/payment-result?status=cancelled&tradeNo=CFTEST000000000001',
    customField1: 'subscription-id',
  })

  assert.equal(params.ReturnURL, 'https://api.example.com/api/payment/ecpay-callback')
  assert.equal(params.OrderResultURL, 'https://api.example.com/api/payment/ecpay-return')
  assert.equal(params.ClientBackURL, 'https://app.example.com/payment-result?status=cancelled&tradeNo=CFTEST000000000001')
  assert.equal(params.NeedExtraPaidInfo, 'Y')
  assert.equal(params.CustomField1, 'subscription-id')
  assert.equal(params.ChoosePayment, 'Credit')
  assert.equal(params.TradeDesc, 'CatfishMembership')
})
