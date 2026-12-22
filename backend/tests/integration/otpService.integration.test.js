jest.mock('../../src/utils/mailer', () => ({
  sendOtpEmail: jest.fn().mockResolvedValue({ messageId: 'mock-email-id' }),
}));

const OtpToken = require('../../src/models/OtpToken');
const { sendOtpEmail } = require('../../src/utils/mailer');
const { compareValue } = require('../../src/utils/hash');
const {
  issueOrUpdateOtp,
  verifyOtpCode,
  issueOtp,
} = require('../../src/services/otpService');
const {
  connectTestDatabase,
  clearTestDatabase,
  closeTestDatabase,
} = require('../helpers/db');

describe('Integration Test: otpService.js + OtpToken (MongoDB)', () => {
  beforeAll(async () => {
    await connectTestDatabase();
  });

  afterEach(async () => {
    await clearTestDatabase();
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await closeTestDatabase();
  });


  // 1. Hàm issueOrUpdateOtp({ email, purpose, isResend })
  describe('issueOrUpdateOtp', () => {
    test('TC-INT-OTP-015 [Biên] - cấp mới khi cửa sổ resend vừa hết hạn đặt lại bộ đếm về 0', async () => {
      const email = 'window-edge@nutrilens.test';
      await OtpToken.create({ email, purpose: 'register', otpHash: 'old-hash', resendCount: 3,
        expiresAt: new Date(Date.now() - 1), windowExpiresAt: new Date(Date.now() - 1) });
      const result = await issueOrUpdateOtp({ email, purpose: 'register', isResend: false });
      expect(result.success).toBe(true);
      expect((await OtpToken.findOne({ email, purpose: 'register' })).resendCount).toBe(0);
    });
    test('TC-INT-OTP-001 [Dương] - cấp mới OTP, chuẩn hóa email, lưu dạng hash vào MongoDB và gọi gửi mail', async () => {
      
      const rawEmail = '  NguoiDung@Example.COM  ';

     
      const result = await issueOrUpdateOtp({
        email: rawEmail,
        purpose: 'register',
        isResend: false,
      });

      
      expect(result).toEqual({
        success: true,
        message: 'Đã gửi mã OTP đến email của bạn',
      });
      expect(sendOtpEmail).toHaveBeenCalledTimes(1);

      
      const [sentEmail, plainOtp, sentPurpose] = sendOtpEmail.mock.calls[0];
      expect(sentEmail).toBe('nguoidung@example.com');
      expect(sentPurpose).toBe('register');
      expect(plainOtp).toMatch(/^\d{6}$/);

   
      const savedRecord = await OtpToken.findOne({
        email: 'nguoidung@example.com',
        purpose: 'register',
      });
      expect(savedRecord).not.toBeNull();
      expect(savedRecord.otpHash).not.toBe(plainOtp); // Không được lưu plain text
      expect(await compareValue(plainOtp, savedRecord.otpHash)).toBe(true);
      expect(savedRecord.attempts).toBe(0);
      expect(savedRecord.resendCount).toBe(0);
    });

    test('TC-INT-OTP-002 [Dương] - tách biệt độc lập OTP giữa mục đích register và reset của cùng 1 email', async () => {
      
      const email = 'user@nutrilens.vn';

     
      await issueOrUpdateOtp({ email, purpose: 'register', isResend: false });
      await issueOrUpdateOtp({ email, purpose: 'reset', isResend: false });


      const allRecords = await OtpToken.find({ email });
      expect(allRecords).toHaveLength(2);
    });

    test('TC-INT-OTP-003 [Dương] - gửi lại mã (isResend = true) tăng resendCount và reset attempts về 0', async () => {
   
      const email = 'resend@nutrilens.vn';
      await issueOrUpdateOtp({ email, purpose: 'register', isResend: false });
      await OtpToken.updateOne({ email, purpose: 'register' }, { $set: { attempts: 3 } });

   
      const resendResult = await issueOrUpdateOtp({
        email,
        purpose: 'register',
        isResend: true,
      });

    
      expect(resendResult).toEqual({
        success: true,
        message: 'Đã gửi lại mã OTP',
      });
      const updatedRecord = await OtpToken.findOne({ email, purpose: 'register' });
      expect(updatedRecord.resendCount).toBe(1);
      expect(updatedRecord.attempts).toBe(0);
    });

    test('TC-INT-OTP-004 [Biên] - cho phép gửi lại tối đa đúng lần thứ 3 trong cửa sổ 15 phút', async () => {
     
      const email = 'boundary3@nutrilens.vn';
      await issueOrUpdateOtp({ email, purpose: 'register', isResend: false });
      await issueOrUpdateOtp({ email, purpose: 'register', isResend: true }); // lần 1
      await issueOrUpdateOtp({ email, purpose: 'register', isResend: true }); // lần 2

 
      const thirdResend = await issueOrUpdateOtp({
        email,
        purpose: 'register',
        isResend: true,
      });


      expect(thirdResend.success).toBe(true);
      const record = await OtpToken.findOne({ email, purpose: 'register' });
      expect(record.resendCount).toBe(3);
    });

    test('TC-INT-OTP-005 [Âm] - chặn gửi lại lần thứ 4 trong cửa sổ 15 phút với mã lỗi 429', async () => {

      const email = 'ratelimit@nutrilens.vn';
      await OtpToken.create({
        email,
        purpose: 'register',
        otpHash: 'existing-hash',
        resendCount: 3,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        windowExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
      });

  
      const blockedResult = await issueOrUpdateOtp({
        email,
        purpose: 'register',
        isResend: true,
      });

   
      expect(blockedResult).toEqual({
        success: false,
        status: 429,
        message: 'Bạn đã yêu cầu gửi lại mã quá số lần cho phép, vui lòng thử lại sau 15 phút',
      });
      expect(sendOtpEmail).not.toHaveBeenCalled();
    });

    test('TC-INT-OTP-006 [Biên] - khi đã qua cửa sổ 15 phút (windowExpiresAt ở quá khứ) thì reset resendCount về 1', async () => {
  
      const email = 'expired-window@nutrilens.vn';
      await OtpToken.create({
        email,
        purpose: 'register',
        otpHash: 'old-hash',
        resendCount: 3,
        expiresAt: new Date(Date.now() - 10 * 60 * 1000),
        windowExpiresAt: new Date(Date.now() - 1000), // Đã qua hạn 1 giây
      });


      const result = await issueOrUpdateOtp({
        email,
        purpose: 'register',
        isResend: true,
      });

     
      expect(result.success).toBe(true);
      const refreshedRecord = await OtpToken.findOne({ email, purpose: 'register' });
      expect(refreshedRecord.resendCount).toBe(1);
    });

    test('TC-INT-OTP-007 [Âm] - lan truyền lỗi nếu sendOtpEmail gửi mail thất bại', async () => {
      // Arrange
      sendOtpEmail.mockRejectedValueOnce(new Error('SMTP connection timeout'));

      // Act & Assert
      await expect(
        issueOrUpdateOtp({
          email: 'mailfail@nutrilens.vn',
          purpose: 'reset',
          isResend: false,
        })
      ).rejects.toThrow('SMTP connection timeout');
    });
  });


  // 2. Hàm verifyOtpCode({ email, purpose, otp })
  describe('verifyOtpCode', () => {
    test('TC-INT-OTP-016 [Âm] - sai OTP ở lần thử thứ 5 vẫn lưu attempts = 5 để lần sau bị khóa', async () => {
      const email = 'attempt-five-wrong@nutrilens.test';
      await issueOrUpdateOtp({ email, purpose: 'register' });
      const issuedOtp = sendOtpEmail.mock.calls[0][1];
      await OtpToken.updateOne({ email, purpose: 'register' }, { $set: { attempts: 4 } });
      const wrongOtp = issuedOtp === '000000' ? '999999' : '000000';
      const result = await verifyOtpCode({ email, purpose: 'register', otp: wrongOtp });
      expect(result.success).toBe(false);
      expect((await OtpToken.findOne({ email, purpose: 'register' })).attempts).toBe(5);
    });
    test('TC-INT-OTP-008 [Dương] - xác thực thành công với mã OTP đúng và tự động xóa bản ghi khỏi MongoDB', async () => {
      // Arrange
      const email = 'verify-ok@nutrilens.vn';
      await issueOrUpdateOtp({ email, purpose: 'register', isResend: false });
      const issuedPlainOtp = sendOtpEmail.mock.calls[0][1];

      // Act
      const result = await verifyOtpCode({
        email: '  VERIFY-OK@NUTRILENS.VN ',
        purpose: 'register',
        otp: issuedPlainOtp,
      });

      // Assert
      expect(result).toEqual({
        success: true,
        message: 'Xác thực OTP thành công',
      });
      // Đảm bảo mã OTP không thể dùng lại lần 2 vì đã bị xóa khỏi DB
      const deletedRecord = await OtpToken.findOne({ email, purpose: 'register' });
      expect(deletedRecord).toBeNull();
    });

    test('TC-INT-OTP-009 [Âm] - trả về 400 khi email chưa từng tạo OTP', async () => {
      // Arrange & Act
      const result = await verifyOtpCode({
        email: 'notfound@nutrilens.vn',
        purpose: 'register',
        otp: '123456',
      });

      // Assert
      expect(result).toEqual({
        success: false,
        status: 400,
        message: 'Mã OTP không tồn tại hoặc đã hết hạn, vui lòng gửi lại mã',
      });
    });

    test('TC-INT-OTP-010 [Âm] - nhập sai OTP sẽ tăng attempts trong MongoDB lên 1 và giữ lại bản ghi', async () => {
      // Arrange
      const email = 'wrong-otp@nutrilens.vn';
      await issueOrUpdateOtp({ email, purpose: 'reset', isResend: false });
      const issuedPlainOtp = sendOtpEmail.mock.calls[0][1];
      const wrongOtp = issuedPlainOtp === '000000' ? '999999' : '000000';

      // Act
      const result = await verifyOtpCode({ email, purpose: 'reset', otp: wrongOtp });

      // Assert
      expect(result).toEqual({
        success: false,
        status: 400,
        message: 'Mã OTP không chính xác',
      });
      const recordInDb = await OtpToken.findOne({ email, purpose: 'reset' });
      expect(recordInDb).not.toBeNull();
      expect(recordInDb.attempts).toBe(1);
    });

    test('TC-INT-OTP-011 [Biên] - nhập đúng OTP ở lần thử thứ 5 (khi attempts = 4) vẫn xác thực thành công', async () => {
      // Arrange
      const email = 'attempt4@nutrilens.vn';
      await issueOrUpdateOtp({ email, purpose: 'register', isResend: false });
      const issuedPlainOtp = sendOtpEmail.mock.calls[0][1];
      await OtpToken.updateOne({ email, purpose: 'register' }, { $set: { attempts: 4 } });

      // Act
      const result = await verifyOtpCode({ email, purpose: 'register', otp: issuedPlainOtp });

      // Assert
      expect(result.success).toBe(true);
      expect(await OtpToken.findOne({ email, purpose: 'register' })).toBeNull();
    });

    test('TC-INT-OTP-012 [Biên] - khi đã chạm ngưỡng attempts = 5 thì dù nhập đúng mã vẫn bị khóa và xóa bản ghi', async () => {
      // Arrange
      const email = 'attempt5@nutrilens.vn';
      await issueOrUpdateOtp({ email, purpose: 'register', isResend: false });
      const issuedPlainOtp = sendOtpEmail.mock.calls[0][1];
      await OtpToken.updateOne({ email, purpose: 'register' }, { $set: { attempts: 5 } });

      // Act
      const result = await verifyOtpCode({ email, purpose: 'register', otp: issuedPlainOtp });

      // Assert
      expect(result.success).toBe(false);
      expect(result.status).toBe(400);
      expect(result.message).toContain('hết hạn hoặc nhập sai quá số lần cho phép');
      expect(await OtpToken.findOne({ email, purpose: 'register' })).toBeNull();
    });

    test('TC-INT-OTP-013 [Biên] - OTP vừa quá hạn 1 mili-giây sẽ bị từ chối và xóa khỏi DB', async () => {
      // Arrange
      const email = 'expired-otp@nutrilens.vn';
      await issueOrUpdateOtp({ email, purpose: 'register', isResend: false });
      const issuedPlainOtp = sendOtpEmail.mock.calls[0][1];
      await OtpToken.updateOne(
        { email, purpose: 'register' },
        { $set: { expiresAt: new Date(Date.now() - 1) } }
      );

      // Act
      const result = await verifyOtpCode({ email, purpose: 'register', otp: issuedPlainOtp });

      // Assert
      expect(result.success).toBe(false);
      expect(result.status).toBe(400);
      expect(await OtpToken.findOne({ email, purpose: 'register' })).toBeNull();
    });
  });


  // 3. Hàm issueOtp(email, purpose)

  describe('issueOtp', () => {
    test('TC-INT-OTP-017 [Dương] - cấp OTP qua hàm tương thích và lưu token trong MongoDB', async () => {
      const email = 'legacy-success@nutrilens.test';
      await expect(issueOtp(email, 'register')).resolves.toBeUndefined();
      expect(await OtpToken.findOne({ email, purpose: 'register' })).not.toBeNull();
      expect(sendOtpEmail).toHaveBeenCalledWith(email, expect.stringMatching(/^\d{6}$/), 'register');
    });
    test('TC-INT-OTP-014 [Âm] - ném Error kèm thuộc tính status = 429 khi vượt quá giới hạn cấp mã', async () => {
      // Arrange
      const email = 'legacy-limit@nutrilens.vn';
      await OtpToken.create({
        email,
        purpose: 'reset',
        otpHash: 'hash',
        resendCount: 3,
        expiresAt: new Date(Date.now() + 60 * 1000),
        windowExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
      });

      // Act & Assert
      await expect(issueOtp(email, 'reset')).rejects.toMatchObject({
        status: 429,
        message: expect.stringContaining('quá số lần cho phép'),
      });
    });
  });
});
