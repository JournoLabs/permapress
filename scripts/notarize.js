import { notarize } from '@electron/notarize';
import path from 'path';

export default async function notarizing(context) {
  const { electronPlatformName, appOutDir } = context;

  if (electronPlatformName !== 'darwin') {
    return;
  }

  if (!process.env.APPLE_ID || !process.env.APPLE_APP_SPECIFIC_PASSWORD) {
    console.log('Skipping notarization - credentials not found');
    return;
  }

  const appName = context.packager.appInfo.productFilename;
  const appPath = path.join(appOutDir, `${appName}.app`);

  console.log(`\n📦 Starting notarization for ${appPath}...`);
  console.log('⏳ This may take 5-15 minutes. Please wait...\n');

  try {
    await notarize({
      tool: 'notarytool',
      appPath,
      appleId: process.env.APPLE_ID,
      appleIdPassword: process.env.APPLE_APP_SPECIFIC_PASSWORD,
      teamId: process.env.APPLE_TEAM_ID,
    });

    console.log('\n✅ Notarization complete!');
  } catch (error) {
    console.error('\n❌ Notarization failed:');
    console.error(error);
    throw error;
  }
}
