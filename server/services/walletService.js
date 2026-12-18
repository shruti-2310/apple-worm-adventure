const User = require('../models/User');
const WalletTransaction = require('../models/WalletTransaction');
const { HttpError } = require('../middleware/errors');

// Coins are NEVER changed by `user.coins += x`; every change is an atomic $inc plus a ledger row.
async function credit(userId, amount, { type = 'CREDIT', source, referenceId, description } = {}) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('credit amount must be a positive integer');
  const user = await User.findByIdAndUpdate(userId, { $inc: { coins: amount } }, { returnDocument: 'after' });
  await WalletTransaction.create({
    userId, type, amount, balanceBefore: user.coins - amount, balanceAfter: user.coins, referenceId, source, description,
  });
  return user;
}

async function debit(userId, amount, { type = 'DEBIT', source, referenceId, description } = {}) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('debit amount must be a positive integer');
  const user = await User.findOneAndUpdate({ _id: userId, coins: { $gte: amount } }, { $inc: { coins: -amount } }, { returnDocument: 'after' });
  if (!user) throw new HttpError(402, 'Not enough coins');
  await WalletTransaction.create({
    userId, type, amount, balanceBefore: user.coins + amount, balanceAfter: user.coins, referenceId, source, description,
  });
  return user;
}

module.exports = { credit, debit };
