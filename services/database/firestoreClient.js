/**
 * Unified Firestore client for tenant services.
 * Browser: Firebase client SDK (js/firebase.js).
 * Railway/server: Firebase Admin SDK when credentials are configured.
 */
import {
    collection,
    doc,
    getDoc as clientGetDoc,
    getDocs as clientGetDocs,
    setDoc as clientSetDoc,
    addDoc as clientAddDoc,
    updateDoc as clientUpdateDoc,
    deleteDoc as clientDeleteDoc,
    query as clientQuery,
    where,
    orderBy,
    limit,
    startAfter,
    serverTimestamp as clientServerTimestamp,
} from "firebase/firestore";
import { db } from "../../js/firebase.js";
import {
    ROOT,
    tenantCollectionPath,
    USER_CONVERSATIONS,
    userConversationPath,
    userConversationMessagesCollectionPath,
    userConversationMessagePath,
    BUSINESS_DIRECTORY,
    businessDirectoryPath,
    networkEntityPath,
    networkRefPath,
} from "./schema.js";
import {
    getAdminFirestore,
    hasAdminCredentials,
    isServerSide,
    adminServerTimestamp,
} from "./firestoreAdmin.js";
import { isActiveStorageMemory } from "../storage/storageAdapter.js";

export function useMemoryStorageBackend() {
    return isActiveStorageMemory();
}

export function useAdminBackend() {
    if (useMemoryStorageBackend()) return false;
    return isServerSide() && Boolean(getAdminFirestore());
}

function normalizeSnap(snap) {
    return {
        exists: () => snap.exists,
        id: snap.id,
        data: () => snap.data(),
    };
}

function normalizeQuerySnap(snapshot) {
    const docs = snapshot.docs.map((d) => ({
        id: d.id,
        data: () => d.data(),
        exists: () => d.exists,
    }));
    return {
        empty: snapshot.empty,
        size: snapshot.size,
        docs,
        forEach: (fn) => docs.forEach((d) => fn({ id: d.id, data: d.data, exists: d.exists })),
    };
}

/** Plain application-level query constraint descriptors (portable Web SDK + Admin SDK). */
export function queryWhere(field, op, value) {
    return { type: "where", field, op, value };
}

export function queryOrderBy(field, direction = "asc") {
    return { type: "orderBy", field, direction };
}

export function queryLimit(value) {
    return { type: "limit", value };
}

export function queryStartAfter(cursorRef) {
    return { type: "startAfter", cursorRef };
}

function isDescriptorQuery(q) {
    return Boolean(q?.collectionRef && Array.isArray(q.constraints));
}

async function buildAdminQuery(collectionRef, constraints) {
    let q = collectionRef.__adminCol;
    for (const c of constraints) {
        if (!c?.type) continue;
        switch (c.type) {
            case "where":
                q = q.where(c.field, c.op, c.value);
                break;
            case "orderBy":
                q = q.orderBy(c.field, c.direction || "asc");
                break;
            case "limit":
                q = q.limit(c.value);
                break;
            case "startAfter": {
                const cursorRef = c.cursorRef;
                if (!cursorRef?.__admin) break;
                const snap = await cursorRef.__admin.get();
                if (snap.exists) q = q.startAfter(snap);
                break;
            }
            default:
                break;
        }
    }
    return q;
}

async function buildClientConstraints(constraints) {
    const out = [];
    for (const c of constraints) {
        if (!c?.type) continue;
        switch (c.type) {
            case "where":
                out.push(where(c.field, c.op, c.value));
                break;
            case "orderBy":
                out.push(orderBy(c.field, c.direction || "asc"));
                break;
            case "limit":
                out.push(limit(c.value));
                break;
            case "startAfter": {
                const cursorRef = c.cursorRef;
                if (!cursorRef || cursorRef.__admin) break;
                const snap = await clientGetDoc(cursorRef);
                if (snap.exists()) out.push(startAfter(snap));
                break;
            }
            default:
                break;
        }
    }
    return out;
}

let pingPromise = null;

export function getFirestore() {
    return useAdminBackend() ? getAdminFirestore() : db;
}

export async function pingFirestore() {
    if (!pingPromise) {
        pingPromise = (async () => {
            if (useAdminBackend()) {
                await getAdminFirestore().collection(ROOT.COMPANIES).limit(1).get();
                return true;
            }
            await clientGetDocs(clientQuery(collection(db, ROOT.COMPANIES), limit(1)));
            return true;
        })();
    }
    return pingPromise;
}

export function companyRef(companyId) {
    if (useAdminBackend()) {
        return { __path: `${ROOT.COMPANIES}/${companyId}`, __admin: getAdminFirestore().doc(`${ROOT.COMPANIES}/${companyId}`) };
    }
    return doc(db, ROOT.COMPANIES, companyId);
}

export function tenantCollectionRef(companyId, subcollection) {
    const path = `${ROOT.COMPANIES}/${companyId}/${subcollection}`;
    if (useAdminBackend()) {
        return { __path: path, __adminCol: getAdminFirestore().collection(path) };
    }
    return collection(db, ROOT.COMPANIES, companyId, subcollection);
}

export function tenantDocRef(companyId, subcollection, docId) {
    const path = `${ROOT.COMPANIES}/${companyId}/${subcollection}/${docId}`;
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id: docId };
    }
    return doc(db, ROOT.COMPANIES, companyId, subcollection, docId);
}

export function globalUserRef(uid) {
    const path = `${ROOT.USERS}/${uid}`;
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id: uid };
    }
    return doc(db, ROOT.USERS, uid);
}

export function userProfileRef(uid) {
    const path = `${ROOT.USER_PROFILES}/${uid}`;
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id: uid };
    }
    return doc(db, ROOT.USER_PROFILES, uid);
}

export function userPreferencesRef(uid) {
    const path = `${ROOT.USER_PREFERENCES}/${uid}`;
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id: uid };
    }
    return doc(db, ROOT.USER_PREFERENCES, uid);
}

export function userConversationsCollectionRef() {
    const path = USER_CONVERSATIONS.ROOT;
    if (useAdminBackend()) {
        return { __path: path, __adminCol: getAdminFirestore().collection(path) };
    }
    return collection(db, USER_CONVERSATIONS.ROOT);
}

export function userConversationRef(conversationId) {
    const path = userConversationPath(conversationId);
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id: conversationId };
    }
    return doc(db, USER_CONVERSATIONS.ROOT, conversationId);
}

export function userConversationMessagesCollectionRef(conversationId) {
    const path = userConversationMessagesCollectionPath(conversationId);
    if (useAdminBackend()) {
        return { __path: path, __adminCol: getAdminFirestore().collection(path) };
    }
    return collection(db, USER_CONVERSATIONS.ROOT, conversationId, USER_CONVERSATIONS.MESSAGES);
}

export function userConversationMessageRef(conversationId, messageId) {
    const path = userConversationMessagePath(conversationId, messageId);
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id: messageId };
    }
    return doc(db, USER_CONVERSATIONS.ROOT, conversationId, USER_CONVERSATIONS.MESSAGES, messageId);
}

/** SNET-01a — server-only (Admin SDK) top-level doc/collection refs. */
function adminOnlyDocRef(path, id) {
    return { __path: path, __admin: getAdminFirestore().doc(path), id };
}

export function networkEntityRef(snId) {
    return adminOnlyDocRef(networkEntityPath(snId), snId);
}

export function networkRefDocRef(refDocId) {
    return adminOnlyDocRef(networkRefPath(refDocId), refDocId);
}

/** SNET-02+ — generic server-only network collection refs (see NETWORK_COLLECTIONS). */
export function networkDocRef(collectionName, id) {
    return adminOnlyDocRef(`${collectionName}/${id}`, id);
}

export function networkCollectionRef(collectionName) {
    return { __path: collectionName, __adminCol: getAdminFirestore().collection(collectionName) };
}

export function businessDirectoryDocRef(companyId) {
    return adminOnlyDocRef(businessDirectoryPath(companyId), companyId);
}

export function businessDirectoryCollectionRef() {
    return { __path: BUSINESS_DIRECTORY.ROOT, __adminCol: getAdminFirestore().collection(BUSINESS_DIRECTORY.ROOT) };
}

export function personalSarahDocRef(uid, subcollection, docId) {
    const path = `${ROOT.PERSONAL_SARAH}/${uid}/${subcollection}/${docId}`;
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id: docId };
    }
    return doc(db, ROOT.PERSONAL_SARAH, uid, subcollection, docId);
}

export function personalSarahCollectionRef(uid, subcollection) {
    const path = `${ROOT.PERSONAL_SARAH}/${uid}/${subcollection}`;
    if (useAdminBackend()) {
        return { __path: path, __adminCol: getAdminFirestore().collection(path) };
    }
    return collection(db, ROOT.PERSONAL_SARAH, uid, subcollection);
}

export function personalKnowledgeSectionRef(uid, sectionKey) {
    const path = `${ROOT.PERSONAL_KNOWLEDGE}/${uid}/sections/${sectionKey}`;
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id: sectionKey };
    }
    return doc(db, ROOT.PERSONAL_KNOWLEDGE, uid, "sections", sectionKey);
}

export function personalKnowledgeDocumentsCollectionRef(uid) {
    const path = `${ROOT.PERSONAL_KNOWLEDGE}/${uid}/documents`;
    if (useAdminBackend()) {
        return { __path: path, __adminCol: getAdminFirestore().collection(path) };
    }
    return collection(db, ROOT.PERSONAL_KNOWLEDGE, uid, "documents");
}

export function personalKnowledgeDocumentRef(uid, docId) {
    const path = `${ROOT.PERSONAL_KNOWLEDGE}/${uid}/documents/${docId}`;
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id: docId };
    }
    return doc(db, ROOT.PERSONAL_KNOWLEDGE, uid, "documents", docId);
}

export function personalKnowledgeDocumentChunksCollectionRef(uid, docId) {
    const path = `${ROOT.PERSONAL_KNOWLEDGE}/${uid}/documents/${docId}/chunks`;
    if (useAdminBackend()) {
        return { __path: path, __adminCol: getAdminFirestore().collection(path) };
    }
    return collection(db, ROOT.PERSONAL_KNOWLEDGE, uid, "documents", docId, "chunks");
}

export function personalKnowledgeDocumentChunkRef(uid, docId, chunkIndex) {
    const id = String(chunkIndex);
    const path = `${ROOT.PERSONAL_KNOWLEDGE}/${uid}/documents/${docId}/chunks/${id}`;
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id };
    }
    return doc(db, ROOT.PERSONAL_KNOWLEDGE, uid, "documents", docId, "chunks", id);
}

export function personalKnowledgeProcessingJobRef(uid, jobId) {
    const path = `${ROOT.PERSONAL_KNOWLEDGE}/${uid}/processingJobs/${jobId}`;
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id: jobId };
    }
    return doc(db, ROOT.PERSONAL_KNOWLEDGE, uid, "processingJobs", jobId);
}

export function personalKnowledgeMemoriesCollectionRef(uid) {
    const path = `${ROOT.PERSONAL_KNOWLEDGE}/${uid}/memories`;
    if (useAdminBackend()) {
        return { __path: path, __adminCol: getAdminFirestore().collection(path) };
    }
    return collection(db, ROOT.PERSONAL_KNOWLEDGE, uid, "memories");
}

export function personalKnowledgeMemoryRef(uid, memoryId) {
    const path = `${ROOT.PERSONAL_KNOWLEDGE}/${uid}/memories/${memoryId}`;
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id: memoryId };
    }
    return doc(db, ROOT.PERSONAL_KNOWLEDGE, uid, "memories", memoryId);
}

export function personalKnowledgeSharesCollectionRef(uid) {
    const path = `${ROOT.PERSONAL_KNOWLEDGE}/${uid}/shares`;
    if (useAdminBackend()) {
        return { __path: path, __adminCol: getAdminFirestore().collection(path) };
    }
    return collection(db, ROOT.PERSONAL_KNOWLEDGE, uid, "shares");
}

export function personalKnowledgeShareRef(uid, shareId) {
    const path = `${ROOT.PERSONAL_KNOWLEDGE}/${uid}/shares/${shareId}`;
    if (useAdminBackend()) {
        return { __path: path, __admin: getAdminFirestore().doc(path), id: shareId };
    }
    return doc(db, ROOT.PERSONAL_KNOWLEDGE, uid, "shares", shareId);
}

export async function getDoc(ref) {
    if (ref?.__admin) {
        return normalizeSnap(await ref.__admin.get());
    }
    return clientGetDoc(ref);
}

export async function getDocs(q) {
    if (isDescriptorQuery(q)) {
        if (q.collectionRef?.__adminCol) {
            const adminQ = await buildAdminQuery(q.collectionRef, q.constraints || []);
            return normalizeQuerySnap(await adminQ.get());
        }
        const clientConstraints = await buildClientConstraints(q.constraints || []);
        return clientGetDocs(clientQuery(q.collectionRef, ...clientConstraints));
    }
    if (q?.__adminCol) {
        const adminQ = await buildAdminQuery({ __adminCol: q.__adminCol }, q.constraints || []);
        return normalizeQuerySnap(await adminQ.get());
    }
    return clientGetDocs(q);
}

export function query(collectionRef, ...constraints) {
    return { collectionRef, constraints };
}

export async function setDoc(ref, data, options = {}) {
    if (ref?.__admin) {
        await ref.__admin.set(data, options);
        return;
    }
    return clientSetDoc(ref, data, options);
}

export async function addDoc(collectionRef, data) {
    if (collectionRef?.__adminCol) {
        const docRef = await collectionRef.__adminCol.add(data);
        return { id: docRef.id, path: docRef.path };
    }
    return clientAddDoc(collectionRef, data);
}

export async function updateDoc(ref, data) {
    if (ref?.__admin) {
        await ref.__admin.update(data);
        return;
    }
    return clientUpdateDoc(ref, data);
}

export async function deleteDoc(ref) {
    if (ref?.__admin) {
        await ref.__admin.delete();
        return;
    }
    return clientDeleteDoc(ref);
}

export function serverTimestamp() {
    if (useAdminBackend()) {
        return adminServerTimestamp();
    }
    return clientServerTimestamp();
}

/** True when Firestore Admin is active and supports runTransaction (Railway production). */
export async function adminFirestoreTransactionsAvailable() {
    return useAdminBackend();
}

/**
 * Run a Firestore Admin transaction. `tx.get/create/update` accept tenantDocRef descriptors.
 * @template T
 * @param {(tx: { get: Function, create: Function, update: Function }) => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function runAdminFirestoreTransaction(fn) {
    const admin = getAdminFirestore();
    if (!admin) {
        throw new Error("Firestore Admin is not configured for transactions");
    }
    return admin.runTransaction(async (transaction) => {
        const tx = {
            async get(ref) {
                const docRef = ref?.__admin ?? ref;
                const snap = await transaction.get(docRef);
                return {
                    exists: () => snap.exists,
                    data: () => snap.data(),
                };
            },
            create(ref, data) {
                transaction.create(ref.__admin ?? ref, data);
            },
            update(ref, data) {
                transaction.update(ref.__admin ?? ref, data);
            },
        };
        return fn(tx);
    });
}

export { hasAdminCredentials, isServerSide };

export {
    collection,
    doc,
    where,
    orderBy,
    limit,
    startAfter,
    tenantCollectionPath,
};
