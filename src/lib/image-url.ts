/** Görsel alanları: dışarıdaki https adresi ya da sisteme yüklenen görsel (`/api/images/<kimlik>`). DB kısıtları aynı deseni kullanır. */
export const IMAGE_URL_PATTERN = "^(https://[^[:space:]]+|/api/images/[0-9a-f-]{36})$";
const IMAGE_URL = /^(https:\/\/\S+|\/api\/images\/[0-9a-f-]{36})$/;
export const isImageUrl = (v: string) => v.length <= 500 && IMAGE_URL.test(v);
