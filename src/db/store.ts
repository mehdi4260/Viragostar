import * as pgRepo from "./repository.ts";
import * as sbRepo from "./supabase-adapter.ts";

export { DEFAULT_SETTINGS, mapUserPublic } from "./repository.ts";

const useSupabase = (): boolean => sbRepo.isSupabaseServerConfigured();

export const ensureSeeded: typeof pgRepo.ensureSeeded = () =>
  useSupabase() ? sbRepo.ensureSeeded() : pgRepo.ensureSeeded();

// Settings
export const getSettings: typeof pgRepo.getSettings = () =>
  useSupabase() ? sbRepo.getSettings() : pgRepo.getSettings();
export const updateSettings: typeof pgRepo.updateSettings = (next) =>
  useSupabase() ? sbRepo.updateSettings(next) : pgRepo.updateSettings(next);

// Articles
export const listArticles: typeof pgRepo.listArticles = (publishedOnly = false) =>
  useSupabase() ? sbRepo.listArticles(publishedOnly) : pgRepo.listArticles(publishedOnly);
export const getArticleById: typeof pgRepo.getArticleById = (id) =>
  useSupabase() ? sbRepo.getArticleById(id) : pgRepo.getArticleById(id);
export const createArticleRecord: typeof pgRepo.createArticleRecord = (article) =>
  useSupabase() ? sbRepo.createArticleRecord(article) : pgRepo.createArticleRecord(article);
export const updateArticleRecord: typeof pgRepo.updateArticleRecord = (id, article) =>
  useSupabase() ? sbRepo.updateArticleRecord(id, article) : pgRepo.updateArticleRecord(id, article);
export const deleteArticleRecord: typeof pgRepo.deleteArticleRecord = (id) =>
  useSupabase() ? sbRepo.deleteArticleRecord(id) : pgRepo.deleteArticleRecord(id);

// Products
export const listProducts: typeof pgRepo.listProducts = (activeOnly = false) =>
  useSupabase() ? sbRepo.listProducts(activeOnly) : pgRepo.listProducts(activeOnly);
export const getProductById: typeof pgRepo.getProductById = (id) =>
  useSupabase() ? sbRepo.getProductById(id) : pgRepo.getProductById(id);
export const createProductRecord: typeof pgRepo.createProductRecord = (product) =>
  useSupabase() ? sbRepo.createProductRecord(product) : pgRepo.createProductRecord(product);
export const updateProductRecord: typeof pgRepo.updateProductRecord = (id, product) =>
  useSupabase() ? sbRepo.updateProductRecord(id, product) : pgRepo.updateProductRecord(id, product);
export const deleteProductRecord: typeof pgRepo.deleteProductRecord = (id) =>
  useSupabase() ? sbRepo.deleteProductRecord(id) : pgRepo.deleteProductRecord(id);

// Discounts
export const listDiscounts: typeof pgRepo.listDiscounts = () =>
  useSupabase() ? sbRepo.listDiscounts() : pgRepo.listDiscounts();
export const getDiscountByCode: typeof pgRepo.getDiscountByCode = (code) =>
  useSupabase() ? sbRepo.getDiscountByCode(code) : pgRepo.getDiscountByCode(code);
export const createDiscountRecord: typeof pgRepo.createDiscountRecord = (d) =>
  useSupabase() ? sbRepo.createDiscountRecord(d) : pgRepo.createDiscountRecord(d);
export const updateDiscountRecord: typeof pgRepo.updateDiscountRecord = (code, patch) =>
  useSupabase() ? sbRepo.updateDiscountRecord(code, patch) : pgRepo.updateDiscountRecord(code, patch);
export const incrementDiscountUsage: typeof pgRepo.incrementDiscountUsage = (code) =>
  useSupabase() ? sbRepo.incrementDiscountUsage(code) : pgRepo.incrementDiscountUsage(code);
export const deleteDiscountRecord: typeof pgRepo.deleteDiscountRecord = (code) =>
  useSupabase() ? sbRepo.deleteDiscountRecord(code) : pgRepo.deleteDiscountRecord(code);

// Orders
export const listOrders: typeof pgRepo.listOrders = () =>
  useSupabase() ? sbRepo.listOrders() : pgRepo.listOrders();
export const getOrderById: typeof pgRepo.getOrderById = (orderId) =>
  useSupabase() ? sbRepo.getOrderById(orderId) : pgRepo.getOrderById(orderId);
export const createOrderRecord: typeof pgRepo.createOrderRecord = (order) =>
  useSupabase() ? sbRepo.createOrderRecord(order) : pgRepo.createOrderRecord(order);
export const updateOrderRecord: typeof pgRepo.updateOrderRecord = (orderId, patch) =>
  useSupabase() ? sbRepo.updateOrderRecord(orderId, patch) : pgRepo.updateOrderRecord(orderId, patch);
export const deleteOrderRecord: typeof pgRepo.deleteOrderRecord = (orderId) =>
  useSupabase() ? sbRepo.deleteOrderRecord(orderId) : pgRepo.deleteOrderRecord(orderId);

// Newsletter
export const listSubscribers: typeof pgRepo.listSubscribers = () =>
  useSupabase() ? sbRepo.listSubscribers() : pgRepo.listSubscribers();
export const addSubscriber: typeof pgRepo.addSubscriber = (email) =>
  useSupabase() ? sbRepo.addSubscriber(email) : pgRepo.addSubscriber(email);
export const deleteSubscriber: typeof pgRepo.deleteSubscriber = (email) =>
  useSupabase() ? sbRepo.deleteSubscriber(email) : pgRepo.deleteSubscriber(email);

// Users & RBAC
export const listUsersRaw: typeof pgRepo.listUsersRaw = () =>
  useSupabase() ? sbRepo.listUsersRaw() : pgRepo.listUsersRaw();
export const getUserByIdRaw = (id: number): Promise<sbRepo.UserRow | null> =>
  useSupabase() ? sbRepo.getUserByIdRaw(id) : pgRepo.getUserByIdRaw(id);
export const getUserByEmailRaw = (email: string): Promise<sbRepo.UserRow | null> =>
  useSupabase() ? sbRepo.getUserByEmailRaw(email) : pgRepo.getUserByEmailRaw(email);
export const getUserByUidRaw = (uid: string): Promise<sbRepo.UserRow | null> =>
  useSupabase() ? sbRepo.getUserByUidRaw(uid) : pgRepo.getUserByUidRaw(uid);
export const countUsers: typeof pgRepo.countUsers = () =>
  useSupabase() ? sbRepo.countUsers() : pgRepo.countUsers();
export const createUserRaw: typeof pgRepo.createUserRaw = (input) =>
  useSupabase() ? sbRepo.createUserRaw(input) : pgRepo.createUserRaw(input);
export const upsertFirebaseUser: typeof pgRepo.upsertFirebaseUser = (uid, email, name) =>
  useSupabase() ? sbRepo.upsertFirebaseUser(uid, email, name) : pgRepo.upsertFirebaseUser(uid, email, name);
export const updateUserRaw = (
  id: number,
  patch: Parameters<typeof sbRepo.updateUserRaw>[1]
): Promise<sbRepo.UserRow | null> =>
  useSupabase() ? sbRepo.updateUserRaw(id, patch) : pgRepo.updateUserRaw(id, patch);
export const deleteUserRaw = (id: number): Promise<sbRepo.UserRow | null> =>
  useSupabase() ? sbRepo.deleteUserRaw(id) : pgRepo.deleteUserRaw(id);

// Audit logs
export const recordAuditEntry: typeof pgRepo.recordAuditEntry = (input) =>
  useSupabase() ? sbRepo.recordAuditEntry(input) : pgRepo.recordAuditEntry(input);
export const listAuditEntries: typeof pgRepo.listAuditEntries = (limit = 250) =>
  useSupabase() ? sbRepo.listAuditEntries(limit) : pgRepo.listAuditEntries(limit);

// Comments
export const listApprovedCommentsByArticle: typeof pgRepo.listApprovedCommentsByArticle = (articleId) =>
  useSupabase() ? sbRepo.listApprovedCommentsByArticle(articleId) : pgRepo.listApprovedCommentsByArticle(articleId);
export const listAllComments: typeof pgRepo.listAllComments = () =>
  useSupabase() ? sbRepo.listAllComments() : pgRepo.listAllComments();
export const createCommentRecord: typeof pgRepo.createCommentRecord = (input) =>
  useSupabase() ? sbRepo.createCommentRecord(input) : pgRepo.createCommentRecord(input);
export const updateCommentStatus: typeof pgRepo.updateCommentStatus = (id, status) =>
  useSupabase() ? sbRepo.updateCommentStatus(id, status) : pgRepo.updateCommentStatus(id, status);
export const deleteCommentRecord: typeof pgRepo.deleteCommentRecord = (id) =>
  useSupabase() ? sbRepo.deleteCommentRecord(id) : pgRepo.deleteCommentRecord(id);

// Ad Banners
export const listAdBanners: typeof pgRepo.listAdBanners = () =>
  useSupabase() ? sbRepo.listAdBanners() : pgRepo.listAdBanners();
export const upsertAdBanner: typeof pgRepo.upsertAdBanner = (banner) =>
  useSupabase() ? sbRepo.upsertAdBanner(banner) : pgRepo.upsertAdBanner(banner);

// Contact Messages
export const listContactMessages: typeof pgRepo.listContactMessages = () =>
  useSupabase() ? sbRepo.listContactMessages() : pgRepo.listContactMessages();
export const createContactMessageRecord: typeof pgRepo.createContactMessageRecord = (input) =>
  useSupabase() ? sbRepo.createContactMessageRecord(input) : pgRepo.createContactMessageRecord(input);
export const updateContactMessageStatus: typeof pgRepo.updateContactMessageStatus = (id, status) =>
  useSupabase() ? sbRepo.updateContactMessageStatus(id, status) : pgRepo.updateContactMessageStatus(id, status);
export const deleteContactMessageRecord: typeof pgRepo.deleteContactMessageRecord = (id) =>
  useSupabase() ? sbRepo.deleteContactMessageRecord(id) : pgRepo.deleteContactMessageRecord(id);

// Media upload (Supabase Storage)
export const isSupabaseServerConfigured = (): boolean => sbRepo.isSupabaseServerConfigured();
export const isSupabaseStorageAvailable = (): boolean => useSupabase();
export const uploadMediaFile = sbRepo.uploadMediaToSupabase;

