# Placing an order reserves inventory twice

## Report

A single order reserves warehouse stock twice. After one successful
`POST /orders`, the ordered SKU's available quantity drops by **double** the
ordered quantity. An order should reserve its stock exactly once.

Reproduce against the deployed example platform:

```sh
curl --request POST \
  --url https://api.awilixify.site/orders \
  --header 'content-type: application/json' \
  --data '{"customerId":"customer-001","lines":[{"sku":"coffee-beans","quantity":2}]}'
```

## Acceptance criteria

- A placed order reserves each line's quantity exactly once; stock moves by the
  ordered amount, not a multiple of it.
- A valid order still succeeds and is reported as reserved.
- Do not weaken the warehouse inventory validation.
