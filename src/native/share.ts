// Hands a file to the iPhone's share sheet, where you choose who or what gets it. In a browser it is downloaded.
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/** iOS empties this folder by itself, and it is not part of the iPhone's backup. */
const directory = Directory.Cache;

/** Text comes in parts, because all photos in one piece may be more than the phone can hold. Gives false when you closed the sheet. */
export async function shareFile(name: string, content: Blob | AsyncIterable<string>): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    const parts: BlobPart[] = [];
    if (content instanceof Blob) parts.push(content);
    else for await (const part of content) parts.push(part);
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(parts)), download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    return true;
  }
  const path = `share/${name}`;
  await Filesystem.rmdir({ directory, path: 'share', recursive: true }).catch(() => {}); // left behind when Flora was closed while sharing
  try {
    if (content instanceof Blob) {
      await Filesystem.writeFile({ directory, path, data: await base64(content), recursive: true });
    } else {
      await Filesystem.writeFile({ directory, path, data: '', encoding: Encoding.UTF8, recursive: true });
      for await (const data of content) await Filesystem.appendFile({ directory, path, data, encoding: Encoding.UTF8 });
    }
    const { uri } = await Filesystem.getUri({ directory, path });
    return await Share.share({ files: [uri] }).then(
      () => true,
      (error: Error) => {
        if (/cancel/i.test(error.message)) return false;
        throw error;
      },
    );
  } finally {
    await Filesystem.deleteFile({ directory, path }).catch(() => {}); // the one you shared it with has its own copy by now
  }
}

const base64 = (blob: Blob) =>
  new Promise<string>((done, failed) => {
    const reader = new FileReader();
    reader.onload = () => done((reader.result as string).split(',')[1]);
    reader.onerror = () => failed(reader.error);
    reader.readAsDataURL(blob);
  });
