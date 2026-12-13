export function checkoutPrice(price: number, discount?: number | null) {
  return typeof discount === "number" && Number.isSafeInteger(discount) && discount >= 1000 && discount < price
    ? discount
    : price;
}
