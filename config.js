/**
 * تنظیمات فروشگاه — تنها فایلی که برای راه‌اندازی روی هر دامنه باید ویرایش شود.
 * هیچ توکن یا رمز محرمانه‌ای را اینجا نگذارید؛ این فایل در مرورگر مشتری دیده می‌شود.
 */
window.STORE_CONFIG = {
  brandName: "Blu VPN MRKT",
  brandSubtitle: "مجموعه بزرگ خرید کانفیگ پرسرعت",
  brandMark: "B",

  // آدرس API ربات. خالی = حالت نمایشی (بدون بک‌اند).
  //  - با Docker: فقط متغیر API_UPSTREAM را بگذار؛ این مقدار خودکار "/api" می‌شود (نیازی به ویرایش نیست).
  //  - هاست استاتیک جدا: مثلا "https://bot.example.com/api" (و در ربات WEB_ALLOWED_ORIGINS را تنظیم کن).
  apiBaseUrl: "",

  // لینک ربات و پشتیبانی تلگرام
  telegramBotUrl: "#",
  telegramSupportUrl: "https://t.me/BluMRKT",
  telegramSupportHandle: "BluMRKT", // مثال: "@support"

  // شماره کارت فقط از API/تنظیمات فروشگاه خوانده می‌شود؛ اینجا خالی بماند.
  cardNumber: "",
  cardHolder: "",
};
