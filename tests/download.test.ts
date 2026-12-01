import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUniqueFilename,
  generateScreenshotFilename,
  sanitizeZipFilename
} from '../src/utils/download';

test('buildUniqueFilename appends counter suffix for duplicate image names', () => {
  const used = new Set<string>();
  assert.equal(buildUniqueFilename('photo.jpg', used), 'photo.jpg');
  assert.equal(buildUniqueFilename('photo.jpg', used), 'photo_1.jpg');
  assert.equal(buildUniqueFilename('PHOTO.JPG', used), 'PHOTO_2.JPG');
});

test('sanitizeZipFilename strips unsafe path characters and leading dots', () => {
  assert.equal(sanitizeZipFilename('../secret:file?.png'), 'image_.._secret_file_.png');
});

test('generateScreenshotFilename includes capture type and sanitized host', () => {
  const filename = generateScreenshotFilename('https://sub.example.com/page', true);
  assert.match(filename, /^screenshot-fullpage-sub-example-com-\d{4}-\d{2}-\d{2}T/);
});
