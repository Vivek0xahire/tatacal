# 📱 Smart Calculator Mobile App

React Native mobile app for fabric shop billing with super fast entry.

## ✨ Features

- ⚡ **Super Fast Entry** - Auto-focus, keyboard shortcuts
- 📱 **Native Mobile App** - Build APK for Android
- 💾 **MongoDB Backend** - Same database as web app
- 📊 **Reports** - Daily, Monthly, Top Buyers
- 🎨 **Clean UI** - Professional, business-ready design

## 🚀 Setup Instructions

### 1. Install Dependencies

```bash
cd mobile-app
npm install
```

### 2. Configure Backend URL

Edit `config.js`:

**For Emulator (default):**
```javascript
export const API_URL = 'http://10.0.2.2:3000';
```

**For Real Device:**
1. Find your computer's IP address:
   - Windows: Run `ipconfig` in cmd
   - Look for "IPv4 Address" (e.g., 192.168.1.5)

2. Update config.js:
```javascript
export const API_URL = 'http://192.168.1.5:3000';
```

### 3. Make Sure Backend is Running

```bash
# In the main Mobile-cal folder
npm start
```

Backend should be running on http://localhost:3000

## 📱 Run on Android

### Option A: Using Expo Go (Easiest - No APK)

1. Install Expo Go app on your phone from Play Store
2. Run the app:
```bash
npx expo start
```
3. Scan the QR code with Expo Go app

### Option B: Build APK (Recommended for Production)

#### Step 1: Install EAS CLI
```bash
npm install -g eas-cli
```

#### Step 2: Login to Expo
```bash
eas login
```
(Create free account at expo.dev if needed)

#### Step 3: Configure Project
```bash
eas build:configure
```

#### Step 4: Build APK
```bash
eas build -p android --profile preview
```

This will:
- Build your app in the cloud
- Generate an APK file
- Give you a download link

**Build time:** 10-15 minutes

#### Step 5: Download & Install
- Download the APK from the link
- Transfer to your phone
- Install the APK
- Allow "Install from Unknown Sources" if prompted

### Alternative: Local APK Build (Advanced)

If you want to build locally without Expo cloud:

1. Install Android Studio
2. Set up Android SDK
3. Run:
```bash
npx expo prebuild
npx expo run:android --variant release
```

## 🎯 Usage

### Fast Entry Workflow

1. **Enter Client Name** → Press Enter
2. **Enter Price** → Press Enter
3. **Enter Quantity** → Press Enter (adds item automatically)
4. Repeat steps 2-3 for more items
5. **Submit Bill** when done

### Keyboard Shortcuts

- **Enter** after Price → Focus Quantity
- **Enter** after Quantity → Add Item
- Auto-focus back to Price for next item

## 📊 Reports

- **Daily Report** - View all sales for a specific date
- **Monthly Report** - Month-wise sales analysis
- **Top Buyers** - See your best customers

## 🔧 Configuration

### Change App Name

Edit `app.json`:
```json
{
  "name": "Your App Name",
  "slug": "your-app-name"
}
```

### Change App Icon

Replace files in `assets/` folder:
- `icon.png` - App icon (1024x1024)
- `splash.png` - Splash screen (1284x2778)

### Change Colors

Edit styles in:
- `screens/CalculatorScreen.js`
- `screens/ReportsScreen.js`

## 📦 Build for Production

### 1. Update Version

Edit `app.json`:
```json
{
  "version": "1.0.0",
  "android": {
    "versionCode": 1
  }
}
```

### 2. Build Production APK

```bash
eas build -p android --profile production
```

### 3. Publish to Play Store (Optional)

```bash
eas submit -p android
```

## 🐛 Troubleshooting

### "Network Error" when submitting bill

1. Check if backend is running
2. Verify API_URL in config.js
3. Make sure phone and computer are on same WiFi
4. Check firewall settings

### APK not installing

1. Enable "Install from Unknown Sources"
2. Check Android version (requires Android 5.0+)
3. Try uninstalling old version first

### App crashes on startup

1. Clear app data
2. Rebuild the app
3. Check console logs: `npx expo start`

## 📱 System Requirements

### Development
- Node.js 16+
- npm or yarn
- Expo CLI

### Android Device
- Android 5.0 (Lollipop) or higher
- 50 MB free space

## 🔄 Updates

To update the app after making changes:

1. Make your code changes
2. Rebuild APK:
```bash
eas build -p android --profile preview
```
3. Download and install new APK

## 📝 Notes

- Backend must be running for app to work
- Use same WiFi network for phone and computer during development
- For production, deploy backend to a server (Heroku, AWS, etc.)

## 🎨 Customization

The app uses a clean, professional design with:
- Light theme
- Blue primary color (#2563eb)
- Green for success/amounts (#16a34a)
- Red for delete/clear (#dc2626)

Customize colors in the StyleSheet sections of each screen.

---

**Made for Fabric Shops** 🧵
