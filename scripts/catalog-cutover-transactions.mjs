const stamp = (snapshot) => snapshot.exists ? `${snapshot.updateTime.seconds}.${snapshot.updateTime.nanoseconds}` : null;
const ref = (db, collection, id) => db.collection(collection).doc(id);

function checkReads(reads, snapshots) {
  snapshots.forEach((snapshot, index) => {
    const expected = reads[index][1];
    if (snapshot.exists !== expected.exists || stamp(snapshot) !== expected.updateTime) throw new Error(`Conflicto concurrente: ${snapshot.ref.path}`);
  });
}

export async function applyCatalogTransaction(db, plan) {
  await db.runTransaction(async (tx) => {
    const reads = [];
    for (const item of plan.before.services) reads.push([ref(db, "services", item.id), item]);
    for (const { id, data } of plan.source) {
      const pathId = `${data.category}_${data.slug}`;
      reads.push([ref(db, "servicePaths", pathId), plan.before.paths.find((item) => item.id === pathId) || { exists: false, updateTime: null }]);
      reads.push([ref(db, "serviceHistory", id).collection("versions").doc("1"), { exists: false, updateTime: null }]);
      reads.push([ref(db, "serviceDrafts", id), { exists: false, updateTime: null }]);
    }
    checkReads(reads, await Promise.all(reads.map(([document]) => tx.get(document))));
    for (const { id, data } of plan.source) {
      const old = plan.before.services.find((item) => item.id === id);
      tx.set(ref(db, "services", id), data);
      tx.set(ref(db, "servicePaths", `${data.category}_${data.slug}`), { id });
      tx.set(ref(db, "serviceHistory", id).collection("versions").doc("1"), { content: data, legacy: old.data, actor: "migration", action: "migration", at: plan.createdAt });
    }
  });
}

export async function rollbackCatalogTransaction(db, receipt, backup) {
  await db.runTransaction(async (tx) => {
    const reads = [];
    for (const item of receipt.after.services) reads.push([ref(db, "services", item.id), item]);
    for (const item of receipt.after.paths) reads.push([ref(db, "servicePaths", item.id), item]);
    for (const item of receipt.after.history) reads.push([ref(db, "serviceHistory", item.parentId).collection("versions").doc(item.id), item]);
    for (const item of receipt.after.services) reads.push([ref(db, "serviceDrafts", item.id), { exists: false, updateTime: null }]);
    checkReads(reads, await Promise.all(reads.map(([document]) => tx.get(document))));
    for (const item of receipt.after.services) {
      const previous = backup.before.services.find((entry) => entry.id === item.id);
      if (!previous) throw new Error(`Respaldo incompleto: ${item.id}`);
      tx.set(ref(db, "services", item.id), previous.data);
    }
    for (const item of receipt.after.paths) if (!backup.before.paths.some((entry) => entry.id === item.id)) tx.delete(ref(db, "servicePaths", item.id));
    for (const item of receipt.after.history) if (!backup.before.history.some((entry) => entry.parentId === item.parentId && entry.id === item.id)) tx.delete(ref(db, "serviceHistory", item.parentId).collection("versions").doc(item.id));
  });
}
