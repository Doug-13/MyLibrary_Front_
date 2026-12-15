// Testa o envio de arquivos para o Cloudflare R2 (URL assinada pela API + PUT direto).
jest.mock('../src/config/api', () => ({ API_BASE_URL: 'https://api.test' }));

const mockPost = jest.fn();
jest.mock('axios', () => ({ post: (...a) => mockPost(...a) }));

const mockFetch = jest.fn();
const mockUploadProgress = jest.fn();
let mockStatus = 200;
jest.mock('react-native-blob-util', () => ({
  config: () => ({
    fetch: (...args) => {
      mockFetch(...args);
      const p = Promise.resolve({ info: () => ({ status: mockStatus }) });
      p.uploadProgress = (opts, cb) => {
        mockUploadProgress(opts, cb);
        return p;
      };
      return p;
    },
  }),
  wrap: (path) => `WRAP:${path}`,
}));

const { uploadFile, uploadImageIfLocal, deleteFile, guessImageType } = require('../src/service/storage/fileStorage');

beforeEach(() => {
  mockStatus = 200;
  mockFetch.mockClear();
  mockPost.mockReset().mockResolvedValue({
    data: { uploadUrl: 'https://r2.test/put?sig=1', publicUrl: 'https://files.test/images/books/u1/a.jpg', key: 'images/books/u1/a.jpg' },
  });
});

test('pede a URL assinada e envia o arquivo com PUT', async () => {
  const r = await uploadFile({ kind: 'book-cover', localUri: 'file:///data/user/0/cache/Capa%201.jpg' });
  expect(mockPost).toHaveBeenCalledWith('https://api.test/storage/upload-url', { kind: 'book-cover', contentType: 'image/jpeg' });
  expect(mockFetch).toHaveBeenCalledWith('PUT', 'https://r2.test/put?sig=1', { 'Content-Type': 'image/jpeg' }, 'WRAP:/data/user/0/cache/Capa 1.jpg');
  expect(r).toEqual({ url: 'https://files.test/images/books/u1/a.jpg', key: 'images/books/u1/a.jpg' });
});

test('PDF usa application/pdf e repassa o progresso', async () => {
  const onProgress = jest.fn();
  await uploadFile({ kind: 'book-pdf', localUri: 'content://docs/1', onProgress });
  expect(mockPost.mock.calls[0][1]).toEqual({ kind: 'book-pdf', contentType: 'application/pdf' });
  expect(mockFetch.mock.calls[0][3]).toBe('WRAP:content://docs/1');
  mockUploadProgress.mock.calls[0][1]('50', '100');
  expect(onProgress).toHaveBeenCalledWith(50, 100);
});

test('erro HTTP do R2 vira exceção', async () => {
  mockStatus = 403;
  await expect(uploadFile({ kind: 'profile', localUri: 'file:///a.jpg' })).rejects.toThrow('HTTP 403');
});

test('URL remota não é reenviada', async () => {
  await expect(uploadImageIfLocal('profile', 'https://x/a.jpg')).resolves.toBe('https://x/a.jpg');
  expect(mockPost).not.toHaveBeenCalled();
});

test('caminho sem file:// (iOS) é aceito', async () => {
  await uploadImageIfLocal('profile', '/private/tmp/a.png');
  expect(mockPost.mock.calls[0][1].contentType).toBe('image/png');
  expect(mockFetch.mock.calls[0][3]).toBe('WRAP:/private/tmp/a.png');
});

test('deleteFile nunca lança erro', async () => {
  mockPost.mockRejectedValue(new Error('rede'));
  await expect(deleteFile('https://files.test/a.jpg')).resolves.toBeUndefined();
  expect(guessImageType('a.webp')).toBe('image/webp');
});
