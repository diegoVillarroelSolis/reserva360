function validateBooking(payload) {
  const { customerName, roomId, nights } = payload || {};
  if (typeof customerName !== "string" || !customerName.trim() ||
      typeof roomId !== "string" || !Number.isInteger(nights) || nights < 1 || nights > 30) {
    return {
      code: "VALIDATION_ERROR",
      message: "customerName, roomId y nights (1-30) son obligatorios"
    };
  }
  return null;
}

module.exports = { validateBooking };
