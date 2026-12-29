const path = require('path');
const mongoose = require('mongoose');
const User = require('../models/User');
const { CommunityPost, COMMUNITY_TAGS } = require('../models/CommunityPost');
const { isCloudinaryConfigured, uploadFileToCloudinary } = require('../services/cloudinaryStorage');
const { createNotification } = require('../services/notificationService');

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/jfif'];


function parseNutritionData(body) {
  if (!body) return null;
  let calories = null;
  let protein = null;
  let carbs = null;
  let fat = null;

  if (body.nutrition) {
    if (typeof body.nutrition === 'string') {
      try {
        const parsed = JSON.parse(body.nutrition);
        calories = parsed.calories;
        protein = parsed.protein;
        carbs = parsed.carbs;
        fat = parsed.fat;
      } catch (e) {
     
      }
    } else if (typeof body.nutrition === 'object') {
      calories = body.nutrition.calories;
      protein = body.nutrition.protein;
      carbs = body.nutrition.carbs;
      fat = body.nutrition.fat;
    }
  }

  
  if (calories === null && body.calories !== undefined) calories = body.calories;
  if (protein === null && body.protein !== undefined) protein = body.protein;
  if (carbs === null && body.carbs !== undefined) carbs = body.carbs;
  if (fat === null && body.fat !== undefined) fat = body.fat;

  const numOrNull = (v) => {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return isNaN(n) || n < 0 ? null : Math.round(n * 10) / 10;
  };

  calories = numOrNull(calories);
  protein = numOrNull(protein);
  carbs = numOrNull(carbs);
  fat = numOrNull(fat);

  if (calories !== null || protein !== null || carbs !== null || fat !== null) {
    return { calories, protein, carbs, fat };
  }
  return null;
}


async function createPost(req, res) {
  try {
    let { content, tag, imageUrl } = req.body || {};

    
    content = String(content || '').trim();
    if (!content) {
      return res.status(400).json({
        message: 'Nội dung bài viết không được để trống',
      });
    }

    
    tag = String(tag || '').trim();
    if (!tag || !COMMUNITY_TAGS.includes(tag)) {
      tag = 'Chia sẻ chung';
    }

    
    let finalImageUrl = null;

    if (req.file) {
      const file = req.file;

      const isAllowedMime = ALLOWED_MIME_TYPES.includes(file.mimetype) || file.mimetype?.startsWith('image/');
      const ext = path.extname(file.originalname || '').toLowerCase();
      const isAllowedExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.jfif', '.bmp'].includes(ext);

      
      if (!isAllowedMime && !isAllowedExt) {
        return res.status(400).json({
          message: 'Hình ảnh không hợp lệ. Vui lòng chọn ảnh định dạng JPG, PNG, WEBP hoặc GIF.',
        });
      }

    
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        return res.status(400).json({
          message: 'Hình ảnh không hợp lệ. Dung lượng tối đa cho phép là 5MB.',
        });
      }

      if (isCloudinaryConfigured()) {
        try {
          finalImageUrl = await uploadFileToCloudinary(file, 'nutrilens/community');
        } catch (uploadErr) {
          console.warn('[communityController] Lỗi tải lên Cloudinary, dùng base64 dự phòng:', uploadErr.message);
          finalImageUrl = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
        }
      } else {
        finalImageUrl = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
      }
    } else if (imageUrl && typeof imageUrl === 'string') {
      const trimmedUrl = imageUrl.trim();
   
      if (trimmedUrl.startsWith('data:image/')) {
        const matches = trimmedUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (!matches || !ALLOWED_MIME_TYPES.includes(matches[1])) {
          return res.status(400).json({
            message: 'Hình ảnh không hợp lệ',
          });
        }
        
        const approxSize = (matches[2].length * 3) / 4;
        if (approxSize > MAX_IMAGE_SIZE_BYTES) {
          return res.status(400).json({
            message: 'Hình ảnh không hợp lệ. Dung lượng ảnh vượt quá 5MB.',
          });
        }
        finalImageUrl = trimmedUrl;
      } else if (/^https?:\/\//i.test(trimmedUrl)) {
        finalImageUrl = trimmedUrl;
      }
    }

  
    const nutrition = parseNutritionData(req.body);

    const newPost = new CommunityPost({
      authorId: req.user.id,
      content,
      tag,
      imageUrl: finalImageUrl,
      nutrition,
      status: 'published',
      likes: [],
      likeCount: 0,
      comments: [],
      commentCount: 0,
    });

    await newPost.save();

    const populatedPost = await CommunityPost.findById(newPost._id)
      .populate('authorId', 'fullName email avatarUrl role')
      .lean();


    return res.status(201).json({
      message: 'Đăng bài thành công',
      post: populatedPost,
    });
  } catch (error) {
    console.error('[createPost] Lỗi lưu bài viết:', error);
    
    return res.status(500).json({
      message: 'Không thể đăng bài, vui lòng thử lại',
      error: error.message,
    });
  }
}

let cachedSidebarStats = null;
let lastSidebarStatsFetch = 0;
const SIDEBAR_STATS_CACHE_TTL = 10 * 60 * 1000; // 10 phút


async function calculateSidebarStats(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedSidebarStats && now - lastSidebarStatsFetch < SIDEBAR_STATS_CACHE_TTL) {
    return cachedSidebarStats;
  }


  let topContributors = [];
  try {
    const topContributorsAgg = await CommunityPost.aggregate([
      { $match: { status: 'published' } },
      {
        $group: {
          _id: '$authorId',
          postsCount: { $sum: 1 },
          totalLikes: { $sum: '$likeCount' },
        },
      },
      { $sort: { postsCount: -1, totalLikes: -1 } },
      { $limit: 3 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $project: {
          _id: 1,
          postsCount: 1,
          totalLikes: 1,
          fullName: '$user.fullName',
          avatarUrl: '$user.avatarUrl',
          role: '$user.role',
        },
      },
    ]);

    topContributors = topContributorsAgg.map((item) => ({
      _id: item._id,
      id: item._id,
      fullName: item.fullName,
      avatarUrl: item.avatarUrl,
      role: item.role,
      postsCount: item.postsCount,
      totalLikes: item.totalLikes,
    }));
  } catch (aggErr) {
    console.warn('[calculateSidebarStats] Lỗi tính topContributors:', aggErr.message);
  }


  let trendingRecipe = null;
  try {
    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    trendingRecipe = await CommunityPost.findOne({
      status: 'published',
      tag: 'Công thức món ăn',
      createdAt: { $gte: oneWeekAgo },
    })
      .sort({ likeCount: -1, createdAt: -1 })
      .populate('authorId', 'fullName avatarUrl role')
      .lean();

    if (!trendingRecipe) {
      trendingRecipe = await CommunityPost.findOne({
        status: 'published',
        tag: 'Công thức món ăn',
      })
        .sort({ likeCount: -1, createdAt: -1 })
        .populate('authorId', 'fullName avatarUrl role')
        .lean();
    }

    if (!trendingRecipe) {
      trendingRecipe = await CommunityPost.findOne({
        status: 'published',
      })
        .sort({ likeCount: -1, createdAt: -1 })
        .populate('authorId', 'fullName avatarUrl role')
        .lean();
    }
  } catch (recipeErr) {
    console.warn('[calculateSidebarStats] Lỗi lấy trendingRecipe:', recipeErr.message);
  }

  cachedSidebarStats = { topContributors, trendingRecipe };
  lastSidebarStatsFetch = now;
  return cachedSidebarStats;
}


async function getSidebarStats(req, res) {
  try {
    const stats = await calculateSidebarStats();
    return res.status(200).json(stats);
  } catch (error) {
    console.error('[getSidebarStats] Lỗi:', error);
    return res.status(500).json({ message: 'Không thể tải bảng xếp hạng cộng đồng' });
  }
}


async function getPosts(req, res) {
  try {
    const {
      tag,
      page = 1,
      limit = 20,
      search,
      onlyMine,
      filter: filterParam,
      authorId,
      sortBy = 'latest',
    } = req.query;
    const filter = { status: 'published' };
    let viewedAuthor = null;

    // Lọc theo tác giả cụ thể (xem trang bài viết của người khác hoặc cá nhân)
    if (authorId && mongoose.Types.ObjectId.isValid(authorId)) {
      filter.authorId = authorId;

      const targetUser = await User.findById(authorId)
        .select('fullName email avatarUrl role createdAt')
        .lean();

      if (targetUser) {
        const authorPosts = await CommunityPost.find({
          authorId,
          status: 'published',
        })
          .select('likeCount likes')
          .lean();

        const authorPostsCount = authorPosts.length;
        const authorTotalLikes = authorPosts.reduce(
          (acc, p) => acc + (p.likeCount || (p.likes ? p.likes.length : 0)),
          0
        );

        viewedAuthor = {
          id: targetUser._id,
          fullName: targetUser.fullName,
          email: targetUser.email,
          avatarUrl: targetUser.avatarUrl,
          role: targetUser.role,
          createdAt: targetUser.createdAt,
          postsCount: authorPostsCount,
          totalLikes: authorTotalLikes,
        };
      }
    } else if ((onlyMine === 'true' || filterParam === 'mine') && req.user?.id) {
      // Lọc bài viết cá nhân của người dùng đăng nhập 
      filter.authorId = req.user.id;
      filter.status = { $in: ['published', 'hidden'] };
    }

    if (tag && tag !== 'Tất cả' && COMMUNITY_TAGS.includes(tag)) {
      filter.tag = tag;
    }

    
    if (search && typeof search === 'string') {
      const trimmedSearch = search.trim();
 
      if (trimmedSearch.length > 100) {
        return res.status(400).json({ message: 'Thông tin tìm kiếm không hợp lệ' });
      }
      if (trimmedSearch) {
        // Thoát ký tự đặc biệt của regex để truy vấn an toàn
        const safeRegex = trimmedSearch.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
        filter.$or = [
          { content: { $regex: safeRegex, $options: 'i' } },
          { tag: { $regex: safeRegex, $options: 'i' } },
        ];
      }
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    // Xử lý sắp xếp: "latest" (Mới nhất) | "popular" (Thịnh hành / Nhiều tim nhất)
    let sortOrder = { createdAt: -1 };
    if (sortBy === 'popular') {
      sortOrder = { likeCount: -1, createdAt: -1 };
    }

    const [total, posts] = await Promise.all([
      CommunityPost.countDocuments(filter),
      CommunityPost.find(filter)
        .sort(sortOrder)
        .skip(skip)
        .limit(limitNum)
        .populate('authorId', 'fullName email avatarUrl role')
        .populate('comments.authorId', 'fullName email avatarUrl role')
        .lean(),
    ]);

   
    const currentUserId = req.user?.id ? String(req.user.id) : null;
    let userReportedPostIds = new Set();
    if (currentUserId && posts.length > 0) {
      try {
        const { PostReport } = require('../models/PostReport');
        const postIds = posts.map((p) => p._id);
        const userReports = await PostReport.find({
          reporterId: currentUserId,
          postId: { $in: postIds },
        })
          .select('postId')
          .lean();
        userReportedPostIds = new Set(userReports.map((r) => String(r.postId)));
      } catch (repErr) {
        console.warn('[getPosts] Lỗi truy vấn trạng thái báo cáo:', repErr.message);
      }
    }

    const enrichedPosts = posts.map((post) => {
      const isLiked = currentUserId
        ? (post.likes || []).some((uid) => String(uid) === currentUserId)
        : false;
      const isReported = currentUserId
        ? userReportedPostIds.has(String(post._id))
        : false;
      return {
        ...post,
        isLiked,
        isReported,
        likeCount: post.likes ? post.likes.length : 0,
        commentCount: post.comments ? post.comments.length : 0,
      };
    });

    let myStats = { postsCount: 0, totalLikes: 0 };
    if (currentUserId) {
      const userPosts = await CommunityPost.find({
        authorId: currentUserId,
        status: 'published',
      })
        .select('likeCount likes')
        .lean();

      const postsCount = userPosts.length;
      const totalLikes = userPosts.reduce(
        (acc, p) => acc + (p.likeCount || (p.likes ? p.likes.length : 0)),
        0
      );
      myStats = { postsCount, totalLikes };
    }


    const sidebarStats = await calculateSidebarStats();
    const topContributors = sidebarStats.topContributors || [];
    const trendingRecipe = sidebarStats.trendingRecipe || null;

    return res.status(200).json({
      posts: enrichedPosts,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      hasMore: skip + posts.length < total,
      availableTags: ['Tất cả', ...COMMUNITY_TAGS],
      myStats,
      viewedAuthor,
      topContributors,
      trendingRecipe,
      sortBy,
    });
  } catch (error) {
    console.error('[getPosts] Lỗi lấy danh sách bài viết:', error);
    
    return res.status(500).json({
      message: 'Không thể tải kết quả, vui lòng thử lại',
    });
  }
}


async function toggleLike(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const existingPost = await CommunityPost.findOne({ _id: id, status: 'published' })
      .select('_id authorId likes likeCount')
      .lean();
    
    if (!existingPost) {
      return res.status(404).json({ message: 'Bài đăng không còn tồn tại' });
    }

    const hasLiked = (existingPost.likes || []).some((uid) => String(uid) === String(userId));
    let post;
    let isLiked = false;

    if (hasLiked) {
      
      post = await CommunityPost.findOneAndUpdate(
        { _id: id, status: 'published', likes: userId },
        {
          $pull: { likes: userId },
          $inc: { likeCount: -1 },
        },
        { new: true }
      ).lean();
      isLiked = false;
    } else {
     
      post = await CommunityPost.findOneAndUpdate(
        { _id: id, status: 'published', likes: { $ne: userId } },
        {
          $addToSet: { likes: userId },
          $inc: { likeCount: 1 },
        },
        { new: true }
      ).lean();
      isLiked = true;
    }

    
    if (!post) {
      post = await CommunityPost.findById(id).lean();
      isLiked = (post?.likes || []).some((uid) => String(uid) === String(userId));
    }

    const finalLikeCount = Math.max(0, post?.likeCount ?? (post?.likes?.length || 0));

    if (isLiked && post?.authorId && String(post.authorId) !== String(userId)) {
      const senderName = req.user.fullName || 'Một thành viên';
      createNotification({
        userId: post.authorId,
        title: 'Lượt thích bài viết mới',
        message: `${senderName} đã thích bài viết chia sẻ của bạn trên Cộng đồng.`,
        type: 'community_like',
        data: { postId: post._id, link: '/community?filter=mine' },
      }).catch(() => {});
    }

    return res.status(200).json({
      isLiked,
      likeCount: finalLikeCount,
      message: isLiked ? 'Đã thích bài đăng' : 'Đã bỏ thích bài đăng',
    });
  } catch (error) {
    console.error('[toggleLike] Lỗi:', error);
    
    return res.status(500).json({ message: 'Không thể cập nhật trạng thái thích, vui lòng thử lại' });
  }
}


async function addComment(req, res) {
  try {
    const { id } = req.params;
    const { content } = req.body || {};

    
    const trimmedContent = String(content || '').trim();
    if (!trimmedContent) {
      return res.status(400).json({ message: 'Nội dung bình luận không được để trống' });
    }

    const newComment = {
      _id: new mongoose.Types.ObjectId(),
      authorId: req.user.id,
      content: trimmedContent,
      createdAt: new Date(),
    };

    
    const updatedPost = await CommunityPost.findOneAndUpdate(
      { _id: id, status: 'published' },
      {
        $push: { comments: newComment },
        $inc: { commentCount: 1 },
      },
      { new: true }
    )
      .populate('comments.authorId', 'fullName email avatarUrl role')
      .lean();

    
    if (!updatedPost) {
      return res.status(404).json({ message: 'Bài đăng không còn tồn tại hoặc không cho phép bình luận' });
    }

    if (updatedPost.authorId && String(updatedPost.authorId) !== String(req.user.id)) {
      const senderName = req.user.fullName || 'Một thành viên';
      const snippet = trimmedContent.length > 50 ? `${trimmedContent.slice(0, 50)}...` : trimmedContent;
      createNotification({
        userId: updatedPost.authorId,
        title: 'Bình luận mới về bài viết',
        message: `${senderName} đã bình luận: "${snippet}"`,
        type: 'community_comment',
        data: { postId: updatedPost._id, link: '/community?filter=mine' },
      }).catch(() => {});
    }

   
    return res.status(201).json({
      message: 'Bình luận thành công',
      comments: updatedPost.comments || [],
      commentCount: Math.max(0, updatedPost.commentCount ?? (updatedPost.comments?.length || 0)),
    });
  } catch (error) {
    console.error('[addComment] Lỗi:', error);
    
    return res.status(500).json({ message: 'Không thể gửi bình luận, vui lòng thử lại' });
  }
}


async function updateComment(req, res) {
  try {
    const { postId, commentId } = req.params;
    const { content } = req.body || {};

    
    const trimmedContent = String(content || '').trim();
    if (!trimmedContent) {
      return res.status(400).json({ message: 'Nội dung bình luận không được để trống' });
    }

    const post = await CommunityPost.findById(postId);
    
    if (!post || post.status !== 'published') {
      return res.status(404).json({ message: 'Bài đăng không còn tồn tại hoặc không cho phép bình luận' });
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json({ message: 'Bình luận không tồn tại hoặc đã bị xóa' });
    }

 
    if (String(comment.authorId) !== String(req.user.id)) {
      return res.status(403).json({ message: 'Bạn chỉ có quyền chỉnh sửa bình luận của chính mình' });
    }

    comment.content = trimmedContent;
    comment.isEdited = true;
    comment.editedAt = new Date();

    await post.save();

    const updatedPost = await CommunityPost.findById(postId)
      .populate('comments.authorId', 'fullName email avatarUrl role')
      .lean();

   
    return res.status(200).json({
      message: 'Cập nhật bình luận thành công',
      comments: updatedPost.comments,
      commentCount: updatedPost.commentCount,
    });
  } catch (error) {
    console.error('[updateComment] Lỗi:', error);
    return res.status(500).json({ message: 'Không thể cập nhật bình luận, vui lòng thử lại' });
  }
}


async function deleteComment(req, res) {
  try {
    const { postId, commentId } = req.params;
    const post = await CommunityPost.findById(postId).select('authorId comments').lean();
    if (!post) {
      return res.status(404).json({ message: 'Bài đăng không còn tồn tại hoặc không cho phép bình luận' });
    }

    const comment = (post.comments || []).find((c) => String(c._id) === String(commentId));
    if (!comment) {
      return res.status(404).json({ message: 'Bình luận không tồn tại hoặc đã bị xóa' });
    }

    const isCommentAuthor = String(comment.authorId) === String(req.user.id);
    const isPostAuthor = String(post.authorId) === String(req.user.id);
    const isAdmin = req.user.role === 'admin';

    if (!isCommentAuthor && !isPostAuthor && !isAdmin) {
      return res.status(403).json({ message: 'Bạn không có quyền xóa bình luận này' });
    }

    
    const updatedPost = await CommunityPost.findByIdAndUpdate(
      postId,
      {
        $pull: { comments: { _id: commentId } },
        $inc: { commentCount: -1 },
      },
      { new: true }
    )
      .populate('comments.authorId', 'fullName email avatarUrl role')
      .lean();

   
    return res.status(200).json({
      message: 'Xóa bình luận thành công',
      comments: updatedPost?.comments || [],
      commentCount: Math.max(0, updatedPost?.commentCount ?? (updatedPost?.comments?.length || 0)),
    });
  } catch (error) {
    console.error('[deleteComment] Lỗi:', error);
    return res.status(500).json({ message: 'Không thể xóa bình luận, vui lòng thử lại' });
  }
}


async function updatePost(req, res) {
  try {
    const { id } = req.params;
    let { content, tag, imageUrl, removeImage } = req.body || {};

    const post = await CommunityPost.findById(id);
    if (!post || post.status === 'deleted') {
      return res.status(404).json({ message: 'Bài viết không còn tồn tại' });
    }

    const isAuthor = String(post.authorId) === String(req.user.id);
    const isAdmin = req.user.role === 'admin';

    if (!isAuthor && !isAdmin) {
      return res.status(403).json({ message: 'Bạn không có quyền chỉnh sửa bài viết này' });
    }

    
    content = String(content || '').trim();
    if (!content) {
      return res.status(400).json({ message: 'Nội dung bài viết không được để trống' });
    }

  
    tag = String(tag || '').trim();
    if (!tag || !COMMUNITY_TAGS.includes(tag)) {
      tag = post.tag || 'Chia sẻ chung';
    }

    post.content = content;
    post.tag = tag;

    
    if (removeImage === 'true' || removeImage === true) {
      post.imageUrl = null;
    } else if (req.file) {
      const file = req.file;
      const isAllowedMime = ALLOWED_MIME_TYPES.includes(file.mimetype) || file.mimetype?.startsWith('image/');
      const ext = path.extname(file.originalname || '').toLowerCase();
      const isAllowedExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.jfif', '.bmp'].includes(ext);

      if (!isAllowedMime && !isAllowedExt) {
        return res.status(400).json({ message: 'Hình ảnh không hợp lệ' });
      }

      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        return res.status(400).json({ message: 'Hình ảnh không hợp lệ. Dung lượng ảnh vượt quá 5MB.' });
      }

      if (isCloudinaryConfigured()) {
        const uploadResult = await uploadFileToCloudinary(file, 'community_posts');
        post.imageUrl = uploadResult.secure_url;
      } else {
        post.imageUrl = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
      }
    } else if (imageUrl && typeof imageUrl === 'string') {
      const trimmedUrl = imageUrl.trim();
      if (trimmedUrl.startsWith('data:image/') || /^https?:\/\//i.test(trimmedUrl)) {
        post.imageUrl = trimmedUrl;
      }
    }

   
    if (req.body.nutrition !== undefined || req.body.calories !== undefined) {
      post.nutrition = parseNutritionData(req.body);
    }

    post.isEdited = true;
    post.editedAt = new Date();
    await post.save();

    const populatedPost = await CommunityPost.findById(post._id)
      .populate('authorId', 'fullName email avatarUrl role')
      .populate('comments.authorId', 'fullName email avatarUrl role')
      .lean();

    const currentUserId = req.user?.id ? String(req.user.id) : null;
    const isLiked = currentUserId
      ? (populatedPost.likes || []).some((uid) => String(uid) === currentUserId)
      : false;

    return res.status(200).json({
      message: 'Cập nhật bài viết thành công',
      post: {
        ...populatedPost,
        isLiked,
        likeCount: populatedPost.likes ? populatedPost.likes.length : 0,
        commentCount: populatedPost.comments ? populatedPost.comments.length : 0,
      },
    });
  } catch (error) {
    console.error('[updatePost] Lỗi:', error);
    return res.status(500).json({ message: 'Không thể cập nhật bài viết, vui lòng thử lại' });
  }
}


async function deletePost(req, res) {
  try {
    const { id } = req.params;
    const post = await CommunityPost.findById(id);

    if (!post || post.status === 'deleted') {
      return res.status(404).json({ message: 'Bài đăng không còn tồn tại' });
    }

    const isAuthor = String(post.authorId) === String(req.user.id);
    const isAdmin = req.user.role === 'admin';

    if (!isAuthor && !isAdmin) {
      return res.status(403).json({ message: 'Bạn không có quyền xóa bài viết này' });
    }

   
    post.status = 'deleted';
    await post.save();

    return res.status(200).json({ message: 'Đã xóa bài viết thành công' });
  } catch (error) {
    console.error('[deletePost] Lỗi:', error);
    return res.status(500).json({ message: 'Không thể xóa bài viết' });
  }
}


async function getMentionSuggestions(req, res) {
  try {
    const { q = '' } = req.query;
    const queryStr = String(q || '').trim();

  
    let userFilter = { status: { $ne: 'locked' } };
    if (queryStr) {
      const safeRegex = queryStr.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
      userFilter.$or = [
        { fullName: { $regex: safeRegex, $options: 'i' } },
        { email: { $regex: safeRegex, $options: 'i' } },
      ];
    }

    const users = await User.find(userFilter)
      .select('fullName email avatarUrl role')
      .sort({ role: -1, createdAt: -1 })
      .limit(15)
      .lean();

   
    const matchedTags = COMMUNITY_TAGS.filter((tag) => {
      if (tag === 'Tất cả') return false;
      if (!queryStr) return true;
      return tag.toLowerCase().includes(queryStr.toLowerCase());
    });

    return res.status(200).json({
      users: users.map((u) => ({
        id: u._id,
        fullName: u.fullName,
        email: u.email,
        avatarUrl: u.avatarUrl,
        role: u.role,
      })),
      tags: matchedTags,
    });
  } catch (error) {
    console.error('[getMentionSuggestions] Lỗi:', error);
    return res.status(500).json({ message: 'Không thể lấy danh sách gợi ý' });
  }
}


async function reportPost(req, res) {
  try {
    const { PostReport, REPORT_REASONS } = require('../models/PostReport');
    const { id } = req.params;
    const { reason, note, evidenceImageUrl } = req.body || {};

    
    if (!reason || !REPORT_REASONS.includes(reason)) {
      return res.status(400).json({ message: 'Vui lòng chọn lý do báo cáo' });
    }

    const post = await CommunityPost.findById(id);
  
    if (!post || post.status === 'deleted') {
      return res.status(404).json({ message: 'Bài đăng không còn tồn tại' });
    }

    
    const existing = await PostReport.findOne({ postId: id, reporterId: req.user.id });
    if (existing) {
      return res.status(409).json({ message: 'Bạn đã báo cáo bài đăng này' });
    }

  
    let finalEvidenceImageUrl = null;

    if (req.file) {
      const file = req.file;
      const isAllowedMime = ALLOWED_MIME_TYPES.includes(file.mimetype) || file.mimetype?.startsWith('image/');
      const ext = path.extname(file.originalname || '').toLowerCase();
      const isAllowedExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.jfif', '.bmp'].includes(ext);

      if (!isAllowedMime && !isAllowedExt) {
        return res.status(400).json({ message: 'Hình ảnh bằng chứng không hợp lệ' });
      }

      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        return res.status(400).json({ message: 'Hình ảnh bằng chứng vượt quá dung lượng cho phép (5MB)' });
      }

      if (isCloudinaryConfigured()) {
        try {
          finalEvidenceImageUrl = await uploadFileToCloudinary(file, 'nutrilens/reports');
        } catch (uploadErr) {
          console.warn('[reportPost] Lỗi tải lên Cloudinary, dùng base64 dự phòng:', uploadErr.message);
          finalEvidenceImageUrl = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
        }
      } else {
        finalEvidenceImageUrl = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
      }
    } else if (evidenceImageUrl && typeof evidenceImageUrl === 'string') {
      const trimmedUrl = evidenceImageUrl.trim();
      if (trimmedUrl.startsWith('data:image/') || /^https?:\/\//i.test(trimmedUrl)) {
        finalEvidenceImageUrl = trimmedUrl;
      }
    }

    await PostReport.create({
      postId: id,
      reporterId: req.user.id,
      reason,
      note: String(note || '').trim().slice(0, 500),
      evidenceImageUrl: finalEvidenceImageUrl,
    });

    return res.status(201).json({ message: 'Báo cáo thành công' });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Bạn đã báo cáo bài đăng này' });
    }
    console.error('[reportPost] Lỗi:', error);
    return res.status(500).json({ message: 'Không thể gửi báo cáo, vui lòng thử lại' });
  }
}

module.exports = {
  createPost,
  getPosts,
  getSidebarStats,
  calculateSidebarStats,
  getMentionSuggestions,
  toggleLike,
  addComment,
  updateComment,
  deleteComment,
  updatePost,
  deletePost,
  reportPost,
};
