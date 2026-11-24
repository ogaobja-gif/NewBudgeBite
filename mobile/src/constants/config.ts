// Address of the existing PHP API (backend/auth).
//  - Android emulator:  http://10.0.2.2/budgetbite/backend/auth
//  - Real phone (Expo Go, same Wi-Fi): http://YOUR-PC-IP/budgetbite/backend/auth
// You can also set EXPO_PUBLIC_API_URL in a .env file instead of editing this file.
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2/budgetbite/backend/auth';
