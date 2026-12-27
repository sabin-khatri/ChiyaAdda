import crypto from 'node:crypto'

export function createEsewaPayload({ totalAmount, transactionUuid, successUrl, failureUrl }) {
  const productCode = process.env.ESEWA_PRODUCT_CODE || 'EPAYTEST'
  const secretKey = process.env.ESEWA_SECRET_KEY || '8gBm/:&EnhH.1/q'
  const amount = Number(totalAmount).toFixed(2).replace(/\.00$/, '')
  const signedFieldNames = 'total_amount,transaction_uuid,product_code'
  const message = `total_amount=${amount},transaction_uuid=${transactionUuid},product_code=${productCode}`
  const signature = crypto.createHmac('sha256', secretKey).update(message).digest('base64')

  return {
    gatewayUrl: process.env.ESEWA_FORM_URL || 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
    sandbox: !process.env.ESEWA_SECRET_KEY,
    fields: {
      amount,
      tax_amount: '0',
      total_amount: amount,
      transaction_uuid: transactionUuid,
      product_code: productCode,
      product_service_charge: '0',
      product_delivery_charge: '0',
      success_url: successUrl,
      failure_url: failureUrl,
      signed_field_names: signedFieldNames,
      signature,
    },
  }
}

export function verifyEsewaSignature(decodedPayload) {
  const secretKey = process.env.ESEWA_SECRET_KEY || '8gBm/:&EnhH.1/q'
  const fields = String(decodedPayload?.signed_field_names || '')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean)
  if (!fields.length || !decodedPayload?.signature) return false

  const message = fields.map((name) => `${name}=${decodedPayload[name] ?? ''}`).join(',')
  const expected = crypto.createHmac('sha256', secretKey).update(message).digest('base64')
  return expected === decodedPayload.signature && decodedPayload.status === 'COMPLETE'
}

export async function initiateKhaltiPayment({ amountPaisa, orderRef, customerName, phone, returnUrl, websiteUrl }) {
  const khaltiSecret = process.env.KHALTI_SECRET_KEY
  if (!khaltiSecret) {
    // Local sandbox simulation when no live/UAT Khalti secret key is configured
    return {
      sandbox: true,
      pidx: `KHALTI-TEST-${Date.now()}`,
      payment_url: null,
      orderRef,
      amountPaisa,
    }
  }

  const baseUrl = process.env.KHALTI_BASE_URL || 'https://a.khalti.com/api/v2'
  const res = await fetch(`${baseUrl}/epayment/initiate/`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${khaltiSecret}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      return_url: returnUrl,
      website_url: websiteUrl,
      amount: amountPaisa,
      purchase_order_id: orderRef,
      purchase_order_name: `Chiya Ghar Order ${orderRef}`,
      customer_info: {
        name: customerName || 'Chiya Guest',
        phone: phone || '9800000000',
      },
    }),
  })

  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.pidx) {
    throw new Error(data?.detail || 'Could not initiate Khalti payment.')
  }
  return { sandbox: false, ...data }
}

export async function verifyKhaltiPayment(pidx) {
  const khaltiSecret = process.env.KHALTI_SECRET_KEY
  if (!khaltiSecret) {
    if (String(pidx || '').startsWith('KHALTI-TEST-')) {
      return { status: 'Completed', transaction_id: pidx, sandbox: true }
    }
    throw new Error('Invalid sandbox Khalti pidx.')
  }

  const baseUrl = process.env.KHALTI_BASE_URL || 'https://a.khalti.com/api/v2'
  const res = await fetch(`${baseUrl}/epayment/lookup/`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${khaltiSecret}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ pidx }),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new Error(data?.detail || 'Could not verify Khalti payment.')
  }
  return data
}
