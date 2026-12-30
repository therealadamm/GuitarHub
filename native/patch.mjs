// Adds GuitarHub's own Android code to the project that `npx cap add android` creates.
import { cpSync, readFileSync, writeFileSync } from 'node:fs';

const main = 'android/app/src/main';
cpSync('native/java', `${main}/java/com/therealadamm/guitarhub`, { recursive: true });
cpSync('native/res', `${main}/res`, { recursive: true });

const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [from, to] of pairs) {
    if (!s.includes(from)) throw new Error(`${file} changed: can't find ${from}`);
    s = s.replace(from, () => to);
  }
  writeFileSync(file, s);
};
edit(`${main}/AndroidManifest.xml`, [
  ['</intent-filter>', `</intent-filter>

            <intent-filter android:label="GuitarHub">
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="text/plain" />
            </intent-filter>`],
  ['<uses-permission android:name="android.permission.INTERNET" />', `<uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.VIBRATE" />`],
]);
// Dark window behind the page, so there is no white flash while the app opens.
edit(`${main}/res/values/styles.xml`, [
  ['<item name="android:background">@null</item>', '<item name="android:background">@null</item>\n        <item name="android:windowBackground">#101211</item>'],
  ['<item name="android:background">@drawable/splash</item>', '<item name="windowSplashScreenBackground">#101211</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>'],
]);
