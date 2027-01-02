import { useCallback } from 'react';
import {
  getLocalYYYYMM,
  getLocalYYYYMMDD,
  getLocalHHmm,
  calcCreditCardSummary,
  calcFxReserveSummary,
  parseAccountFilter
} from '../utils/formatters';
import { deserializeValue } from '../utils/backup';
import { hapticSuccess } from '../utils/haptics';
import {
  getCol,
  getDocRef,
  addDoc,
  serverTimestamp,
  deleteDoc,
  updateDoc,
  setDoc,
  arrayUnion,
  commitInBatches
} from '../services/firebase';
import { fetchTwdRate, fetchTwdRatesBatch } from '../services/fx';

export function useLedgerActions({
  user,
  data,
  settings,
  ui,
  updateUi,
  activeAccounts,
  settlement,
  showToast,
  confirmAction,
  confirmFlow,
  promptAction,
  doAction,
  isRefreshingFxRates,
  setIsRefreshingFxRates
}) {
  // 標籤管理
  const handleAddGlobalTag = useCallback(
    async (tagName) => {
      if (!tagName.trim() || data.tags.includes(tagName)) return;
      try {
        await setDoc(getDocRef('shared_tags', 'main'), { tags: arrayUnion(tagName) }, { merge: true });
        showToast(`標籤 #${tagName} 已建立`);
      } catch {
        showToast('新增標籤失敗', 'error');
      }
    },
    [data.tags, showToast]
  );

  const handleDeleteGlobalTag = useCallback(
    (tag) => {
      confirmAction(`確定要刪除標籤 #${tag} 嗎？`, async () => {
        const newTags = data.tags.filter((tg) => tg !== tag);
        await setDoc(getDocRef('shared_tags', 'main'), { tags: newTags });
        updateUi({ filterTags: ui.filterTags.filter((tg) => tg !== tag) });
      });
    },
    [confirmAction, data.tags, ui.filterTags, updateUi]
  );

  // 同步信用卡結清狀態（刪除或還原結清轉帳紀錄時回退／重套用 lastPaidStatement）
  const syncCardLastPaidAfterLedgerChange = useCallback(
    async ({ deletedIds = [], restoredTxs = [] }) => {
      try {
        if (deletedIds.length > 0) {
          const deletedSet = new Set(deletedIds);
          const deletedTxs = data.tx.filter((tx) => deletedSet.has(tx.id));
          const affectedCardIds = new Set();

          deletedTxs.forEach((tx) => {
            if (
              tx.type === 'transfer' &&
              tx.toAccountId &&
              (tx.settledStatementKey || tx.tags?.includes('信用卡結清'))
            ) {
              affectedCardIds.add(tx.toAccountId);
            }
          });

          for (const cardId of affectedCardIds) {
            const card = data.accounts.find((a) => a.id === cardId);
            if (!card?.isCredit || !card.lastPaidStatement) continue;

            const deletedMatchesCurrent = deletedTxs.some(
              (tx) =>
                tx.toAccountId === cardId &&
                tx.type === 'transfer' &&
                (tx.settledStatementKey === card.lastPaidStatement ||
                  (!tx.settledStatementKey && tx.tags?.includes('信用卡結清')))
            );
            if (!deletedMatchesCurrent) continue;

            const remainingSettlements = data.tx
              .filter(
                (tx) =>
                  !deletedSet.has(tx.id) &&
                  tx.type === 'transfer' &&
                  tx.toAccountId === cardId &&
                  (tx.settledStatementKey || tx.tags?.includes('信用卡結清'))
              )
              .sort((a, b) =>
                String(b.settledStatementKey || b.date || '').localeCompare(
                  String(a.settledStatementKey || a.date || '')
                )
              );

            const stillCovered = remainingSettlements.some(
              (tx) => tx.settledStatementKey === card.lastPaidStatement
            );
            if (stillCovered) continue;

            const latest = remainingSettlements[0] || null;
            await updateDoc(getDocRef('shared_accounts', card.id), {
              lastPaidStatement: latest?.settledStatementKey || null,
              lastPaidDate: latest?.date || null,
              lastPaidAmount: latest ? Number(latest.amount) || 0 : null,
              updatedAt: serverTimestamp()
            });
          }
        }

        if (restoredTxs.length > 0) {
          const latestByCard = new Map();
          for (const tx of restoredTxs) {
            if (
              tx?.type !== 'transfer' ||
              !tx.toAccountId ||
              !(tx.settledStatementKey || tx.tags?.includes('信用卡結清'))
            ) {
              continue;
            }
            const card = data.accounts.find((a) => a.id === tx.toAccountId);
            if (!card?.isCredit) continue;

            const stmtKey =
              tx.settledStatementKey || calcCreditCardSummary(card, data.tx).statementKey;
            const prevBest = latestByCard.get(card.id)?.stmtKey ?? card.lastPaidStatement;
            if (!prevBest || stmtKey >= prevBest) {
              latestByCard.set(card.id, {
                cardId: card.id,
                stmtKey,
                date: tx.date || '',
                amount: Number(tx.amount) || 0
              });
            }
          }

          for (const entry of latestByCard.values()) {
            await updateDoc(getDocRef('shared_accounts', entry.cardId), {
              lastPaidStatement: entry.stmtKey,
              lastPaidDate: entry.date,
              lastPaidAmount: entry.amount,
              updatedAt: serverTimestamp()
            });
          }
        }
      } catch (err) {
        console.error('[syncCardLastPaid]', err);
      }
    },
    [data.accounts, data.tx]
  );

  // 一鍵繳費、固定轉帳與存錢
  const handleOneClickTransfer = useCallback(
    (bill) => {
      promptAction(`請確認「${bill.name}」本期轉帳金額：`, bill.amount, 'number', (input) => {
        const actualAmount = Number(input);
        if (!actualAmount || actualAmount <= 0 || Number.isNaN(actualAmount)) {
          return showToast('請輸入有效的金額', 'error');
        }
        if (!bill.fromAccountId || !bill.toAccountId || bill.fromAccountId === bill.toAccountId) {
          return showToast('請先設定有效的轉出與轉入帳戶', 'error');
        }
        doAction(async () => {
          const today = new Date();
          const todayStr = getLocalYYYYMMDD(today);
          let effectiveMonthStr = getLocalYYYYMM(today);
          if (today.getDate() >= 20 && bill.dueDate <= 15) {
            effectiveMonthStr = getLocalYYYYMM(new Date(today.getFullYear(), today.getMonth() + 1, 1));
          }
          const toAcc = activeAccounts.find((a) => a.id === bill.toAccountId);
          const cardSummary = toAcc?.isCredit ? calcCreditCardSummary(toAcc, data.tx, today) : null;

          const ledgerPayload = {
            type: 'transfer',
            category: '',
            accountId: null,
            fromAccountId: bill.fromAccountId,
            toAccountId: bill.toAccountId,
            amount: actualAmount,
            note: bill.name,
            date: todayStr,
            month: getLocalYYYYMM(today),
            recordTime: getLocalHHmm(today),
            payer: activeAccounts.find((a) => a.id === bill.fromAccountId)?.type || 'joint',
            split: 'none',
            tags: ['固定轉帳'],
            createdAt: serverTimestamp(),
            createdBy: user ? user.uid : 'unknown'
          };
          if (cardSummary?.statementKey) {
            ledgerPayload.settledStatementKey = cardSummary.statementKey;
          }

          await addDoc(getCol('shared_ledger'), ledgerPayload);
          if (toAcc?.isCredit && cardSummary?.statementKey) {
            await updateDoc(getDocRef('shared_accounts', toAcc.id), {
              lastPaidStatement: cardSummary.statementKey,
              lastPaidDate: todayStr,
              lastPaidAmount: actualAmount,
              updatedAt: serverTimestamp()
            });
          }
          await updateDoc(getDocRef('shared_bills', bill.id), {
            isPaid: true,
            lastPaidMonth: effectiveMonthStr,
            lastPaidDate: todayStr
          });
        }, `「${bill.name}」已轉帳並寫入帳本`);
      });
    },
    [promptAction, showToast, doAction, activeAccounts, data.tx, user]
  );

  const handleOneClickPay = useCallback(
    (bill) => {
      if (bill.kind === 'transfer') return handleOneClickTransfer(bill);
      promptAction(`請確認「${bill.name}」本期繳款金額：`, bill.amount, 'number', (input) => {
        const actualAmount = Number(input);
        if (!actualAmount || actualAmount <= 0 || Number.isNaN(actualAmount)) {
          return showToast('請輸入有效的金額', 'error');
        }
        doAction(async () => {
          const accIds =
            bill.accountIds && bill.accountIds.length > 0
              ? bill.accountIds
              : [activeAccounts[0]?.id].filter(Boolean);
          const splitAmount = Math.round(actualAmount / accIds.length);
          const today = new Date();
          let effectiveMonthStr = getLocalYYYYMM(today);
          if (today.getDate() >= 20 && bill.dueDate <= 15) {
            effectiveMonthStr = getLocalYYYYMM(new Date(today.getFullYear(), today.getMonth() + 1, 1));
          }
          for (const accId of accIds) {
            await addDoc(getCol('shared_ledger'), {
              type: 'expense',
              category: '居家',
              accountId: accId,
              amount: splitAmount,
              note: accIds.length > 1 ? `${bill.name} (共同分攤)` : bill.name,
              date: getLocalYYYYMMDD(today),
              month: getLocalYYYYMM(today),
              recordTime: getLocalHHmm(today),
              payer: activeAccounts.find((a) => a.id === accId)?.type || 'joint',
              split: 'none',
              tags: ['固定帳單'],
              createdAt: serverTimestamp(),
              createdBy: user ? user.uid : 'unknown'
            });
          }
          await updateDoc(getDocRef('shared_bills', bill.id), {
            isPaid: true,
            lastPaidMonth: effectiveMonthStr,
            lastPaidDate: getLocalYYYYMMDD(today)
          });
        }, `「${bill.name}」已繳費並寫入帳本`);
      });
    },
    [handleOneClickTransfer, promptAction, showToast, doAction, activeAccounts, user]
  );

  const handleOneClickSaving = useCallback(
    (saving) => {
      promptAction(`請確認「${saving.name}」本期存入金額：`, saving.amount, 'number', (input) => {
        const actualAmount = Number(input);
        if (!actualAmount || actualAmount <= 0 || Number.isNaN(actualAmount)) {
          return showToast('請輸入有效的金額', 'error');
        }
        doAction(async () => {
          const today = new Date();
          let effectiveMonthStr = getLocalYYYYMM(today);
          if (today.getDate() >= 20 && saving.dueDate <= 15) {
            effectiveMonthStr = getLocalYYYYMM(new Date(today.getFullYear(), today.getMonth() + 1, 1));
          }
          const fromAccId =
            activeAccounts.find((a) => a.id !== saving.accountId)?.id || activeAccounts[0]?.id || '';
          await addDoc(getCol('shared_ledger'), {
            type: 'transfer',
            category: '存錢計畫',
            accountId: null,
            toAccountId: saving.accountId,
            fromAccountId: fromAccId,
            amount: actualAmount,
            note: saving.name,
            date: getLocalYYYYMMDD(today),
            month: getLocalYYYYMM(today),
            recordTime: getLocalHHmm(today),
            payer: 'joint',
            split: 'none',
            tags: ['自動存錢'],
            createdAt: serverTimestamp(),
            createdBy: user ? user.uid : 'unknown'
          });
          await updateDoc(getDocRef('shared_savings', saving.id), {
            isSaved: true,
            lastSavedMonth: effectiveMonthStr,
            lastSavedDate: getLocalYYYYMMDD(today)
          });
        }, `「${saving.name}」已存入並寫入帳本`);
      });
    },
    [promptAction, showToast, doAction, activeAccounts, user]
  );

  // 代墊一鍵結清
  const handleSettleNow = useCallback(() => {
    if (settlement.status !== 'unsettled') return;
    const amt = Math.round(settlement.amt);
    const fromLabel = settlement.who === 'husband' ? '老公' : '老婆';
    const toLabel = settlement.to === 'husband' ? '老公' : '老婆';
    confirmAction(
      `確定執行「${fromLabel} 轉給 ${toLabel} $${amt.toLocaleString()}」並將本期 ${settlement.txIds?.length || 0} 筆代墊標記為已結清嗎？`,
      async () => {
        const fromAcc = activeAccounts.find((a) => a.type === settlement.who) || activeAccounts[0];
        const toAcc =
          activeAccounts.find((a) => a.type === settlement.to && a.id !== fromAcc?.id) ||
          activeAccounts.find((a) => a.id !== fromAcc?.id) ||
          fromAcc;

        const today = new Date();
        if (fromAcc && toAcc && fromAcc.id !== toAcc.id) {
          await addDoc(getCol('shared_ledger'), {
            type: 'transfer',
            category: '',
            fromAccountId: fromAcc.id,
            toAccountId: toAcc.id,
            accountId: null,
            amount: amt,
            note: `代墊結清 (${fromLabel}➔${toLabel})`,
            date: getLocalYYYYMMDD(today),
            month: getLocalYYYYMM(today),
            recordTime: getLocalHHmm(today),
            payer: settlement.who,
            split: 'none',
            tags: ['代墊結清'],
            createdAt: serverTimestamp(),
            createdBy: user ? user.uid : 'unknown'
          });
        }
        if (settlement.txIds?.length > 0) {
          await commitInBatches(
            settlement.txIds.map((id) => ({
              type: 'update',
              ref: getDocRef('shared_ledger', id),
              data: { isSettled: true, settledAt: serverTimestamp() }
            }))
          );
        }
        showToast('🎉 已完成代墊結清並建立轉帳紀錄！');
      }
    );
  }, [settlement, confirmAction, activeAccounts, user, showToast]);

  // 記帳儲存、購物轉記帳、AI 批次記帳
  const handleOpenTx = useCallback((tx = null) => updateUi({ modal: 'tx', selectedTx: tx }), [updateUi]);

  const handleShoppingToTx = useCallback(
    (item) => {
      const shopCat =
        data.categories.expense?.find((c) => c.name === '購物')?.name ||
        data.categories.expense?.[0]?.name ||
        '購物';
      updateUi({
        modal: 'tx',
        selectedTx: {
          _shoppingId: item.id,
          type: 'expense',
          category: shopCat,
          note: item.text,
          tags: ['採買清單']
        }
      });
    },
    [data.categories.expense, updateUi]
  );

  const handleBatchAiSave = useCallback(
    async (items) => {
      try {
        const fallbackAcc = activeAccounts[0];
        let writtenCount = 0;
        let skippedTransfers = 0;

        for (const item of items) {
          const { recordDate, recordTime, ...payload } = item;
          if (payload.type === 'transfer') {
            const fromExists = activeAccounts.some((a) => a.id === payload.fromAccountId);
            const toExists = activeAccounts.some((a) => a.id === payload.toAccountId);
            if (!fromExists || !toExists || payload.fromAccountId === payload.toAccountId) {
              skippedTransfers += 1;
              continue;
            }
            payload.category = '';
            payload.accountId = null;
          } else if (!payload.accountId) {
            if (!fallbackAcc) {
              showToast('帳戶資料尚在載入中，請稍候一秒再儲存！', 'error');
              return;
            }
            payload.accountId = fallbackAcc.id;
            payload.payer = fallbackAcc.type || 'joint';
          }
          const dStr = recordDate || getLocalYYYYMMDD(new Date());
          await addDoc(getCol('shared_ledger'), {
            ...payload,
            date: dStr,
            month: dStr.substring(0, 7),
            recordTime: recordTime || getLocalHHmm(new Date()),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user ? user.uid : 'unknown'
          });
          writtenCount += 1;
        }

        if (writtenCount === 0 && skippedTransfers > 0) {
          showToast('轉帳帳戶無效或相同，未能寫入任何紀錄', 'error');
          return;
        }
        hapticSuccess();
        if (skippedTransfers > 0) {
          showToast(`已寫入 ${writtenCount} 筆，略過 ${skippedTransfers} 筆無效轉帳`, 'error');
        } else {
          showToast(`✨ 已批次寫入 ${writtenCount} 筆 AI 記帳！`);
        }
        updateUi({ modal: null, selectedTx: null });
      } catch (err) {
        showToast(`批次入帳失敗: ${err.message}`, 'error');
      }
    },
    [activeAccounts, user, showToast, updateUi]
  );

  const handleSoftDeleteTx = useCallback(
    async (id) => {
      try {
        const targetTx = data.tx.find((tx) => tx.id === id) || null;
        await updateDoc(getDocRef('shared_ledger', id), {
          isDeleted: true,
          deletedAt: serverTimestamp()
        });
        await syncCardLastPaidAfterLedgerChange({ deletedIds: [id] });
        updateUi({ modal: null, confirm: null, selectedTx: null });
        showToast('已移至垃圾桶', 'success', {
          duration: 5000,
          actionLabel: '復原',
          onAction: async () => {
            try {
              await updateDoc(getDocRef('shared_ledger', id), {
                isDeleted: false,
                deletedAt: null
              });
              if (targetTx) {
                await syncCardLastPaidAfterLedgerChange({ restoredTxs: [targetTx] });
              }
              showToast('已復原紀錄');
            } catch (e) {
              showToast(`復原失敗: ${e.message}`, 'error');
            }
          }
        });
      } catch (e) {
        showToast(`刪除失敗: ${e.message}`, 'error');
      }
    },
    [data.tx, syncCardLastPaidAfterLedgerChange, showToast, updateUi]
  );

  const handleRestoreTrashTx = useCallback(
    async (tx) => {
      if (!tx?.id) return;
      try {
        await updateDoc(getDocRef('shared_ledger', tx.id), {
          isDeleted: false,
          deletedAt: null
        });
        await syncCardLastPaidAfterLedgerChange({ restoredTxs: [tx] });
        hapticSuccess();
        showToast('✨ 已復原紀錄');
      } catch (e) {
        showToast(`復原失敗: ${e.message}`, 'error');
      }
    },
    [syncCardLastPaidAfterLedgerChange, showToast]
  );

  const handleBatchRestoreTrash = useCallback(
    async (ids) => {
      if (!Array.isArray(ids) || ids.length === 0) return;
      try {
        const idSet = new Set(ids);
        const targetTxs = (data.trash || []).filter((tx) => idSet.has(tx.id));
        await commitInBatches(
          ids.map((id) => ({
            type: 'update',
            ref: getDocRef('shared_ledger', id),
            data: { isDeleted: false, deletedAt: null }
          }))
        );
        if (targetTxs.length > 0) {
          await syncCardLastPaidAfterLedgerChange({ restoredTxs: targetTxs });
        }
        hapticSuccess();
        showToast(`✨ 已批次復原 ${ids.length} 筆紀錄`);
      } catch (e) {
        showToast(`批次復原失敗: ${e.message}`, 'error');
      }
    },
    [data.trash, syncCardLastPaidAfterLedgerChange, showToast]
  );

  const handleBatchHardDeleteTrash = useCallback(
    async (ids, customSuccessMsg = null) => {
      if (!Array.isArray(ids) || ids.length === 0) return;
      try {
        await commitInBatches(
          ids.map((id) => ({
            type: 'delete',
            ref: getDocRef('shared_ledger', id)
          }))
        );
        showToast(customSuccessMsg || `🗑️ 已永久刪除 ${ids.length} 筆紀錄`);
      } catch (e) {
        showToast(`永久刪除失敗: ${e.message}`, 'error');
      }
    },
    [showToast]
  );

  const handleDuplicateTx = useCallback(
    (tx) => {
      const systemTags = ['代墊結清', '餘額校正', '信用卡結清'];
      const cleanedTags = (tx.tags || []).filter((tg) => !systemTags.includes(tg));
      const baseNote = (tx.note || '').replace(/\s*\(\d+\/\d+期\)$/, '');
      const hasForeignInTravel =
        settings.travelMode &&
        tx.foreignCurrency?.code &&
        (settings.travelCurrencies || []).some((c) => c.code === tx.foreignCurrency.code);

      const duplicated = {
        type: tx.type || 'expense',
        category: tx.category || '',
        accountId: tx.type === 'transfer' ? '' : tx.accountId || '',
        fromAccountId: tx.type === 'transfer' ? tx.fromAccountId || '__external__' : '',
        toAccountId: tx.type === 'transfer' ? tx.toAccountId || '__external__' : '',
        amount: hasForeignInTravel ? String(tx.foreignCurrency.amount) : String(tx.amount || ''),
        note: hasForeignInTravel
          ? baseNote.replace(/^\[[^\]]+\s[A-Z]{3}\s[\d.]+\]\s*/, '')
          : baseNote,
        tags: cleanedTags,
        isNonEssential: Boolean(tx.isNonEssential),
        split: tx.split || 'none',
        splitMode: tx.splitMode || 'ratio',
        splitRatio: tx.splitRatio || null,
        splitExact: tx.splitExact || null,
        date: getLocalYYYYMMDD(new Date()),
        recordTime: getLocalHHmm(new Date())
      };
      if (hasForeignInTravel) {
        duplicated._prefillCurrency = tx.foreignCurrency.code;
      }
      updateUi({ modal: 'tx', selectedTx: duplicated });
    },
    [settings.travelMode, settings.travelCurrencies, updateUi]
  );

  const handleTxSave = useCallback(
    async (txData) => {
      const {
        id,
        _shoppingId,
        _keepOpen = false,
        _onSaved = null,
        recordDate,
        recordTime,
        installment = 1,
        ...payload
      } = txData;
      if (payload.type !== 'transfer' && !payload.accountId) {
        const scope = parseAccountFilter(ui.filterAccount, activeAccounts);
        const fallbackAcc =
          (scope.mode === 'single'
            ? scope.account
            : scope.mode === 'owner'
              ? scope.matchedAccounts.find((a) => !a.isCredit) || scope.matchedAccounts[0]
              : null) || activeAccounts[0];
        if (!fallbackAcc) {
          showToast('帳戶資料尚在載入中，請稍候一秒再儲存！', 'error');
          return;
        }
        payload.accountId = fallbackAcc.id;
        payload.payer = fallbackAcc.type || 'joint';
      }
      payload.updatedAt = serverTimestamp();
      const baseDateStr = recordDate || getLocalYYYYMMDD(ui.date);
      payload.recordTime = recordTime || getLocalHHmm(new Date());
      Object.keys(payload).forEach((key) => payload[key] === undefined && delete payload[key]);

      const saveActual = async () => {
        if (id) {
          payload.date = baseDateStr;
          payload.month = payload.date.substring(0, 7);
          await doAction(() => updateDoc(getDocRef('shared_ledger', id), payload), '修改成功');
        } else {
          const baseAmt = Math.round(payload.amount / installment);
          const firstAmt = payload.amount - baseAmt * (installment - 1);
          const [y, m, d] = baseDateStr.split('-').map(Number);

          try {
            for (let i = 0; i < installment; i++) {
              const maxDay = new Date(y, m + i, 0).getDate();
              const tDate = new Date(y, m - 1 + i, Math.min(d, maxDay));
              const dStr = getLocalYYYYMMDD(tDate);
              await addDoc(getCol('shared_ledger'), {
                ...payload,
                amount: i === 0 ? firstAmt : baseAmt,
                date: dStr,
                month: dStr.substring(0, 7),
                note: installment > 1 ? `${payload.note} (${i + 1}/${installment}期)`.trim() : payload.note,
                createdAt: serverTimestamp(),
                createdBy: user ? user.uid : 'unknown'
              });
            }
            if (_shoppingId) {
              await updateDoc(getDocRef('shared_shopping', _shoppingId), { completed: true }).catch(() => {});
            }
            hapticSuccess();
            if (_keepOpen) {
              showToast('已儲存！可繼續記下一筆');
              _onSaved?.();
              updateUi({ confirm: null });
              return;
            }
            showToast(`記帳成功${installment > 1 ? ` (已分 ${installment} 期自動入帳)` : ''}`);
          } catch {
            showToast('儲存失敗', 'error');
          }
          updateUi({ modal: null, confirm: null, selectedTx: null });
        }
      };

      if (payload.amount >= 1000000) {
        return confirmFlow('金額高達百萬！請確認解鎖', saveActual, {
          requireText: '確認解鎖',
          confirmText: '解鎖並儲存',
          tone: 'danger'
        });
      }
      if (baseDateStr > getLocalYYYYMMDD(new Date()) && installment === 1) {
        return confirmFlow('確定要記錄未來的帳務嗎？', saveActual, {
          confirmText: '確認記帳',
          tone: 'warning'
        });
      }
      const isDuplicate = data.tx.some((tx) => {
        if (tx.id === id || tx.date !== baseDateStr || tx.amount !== payload.amount) return false;
        if ((tx.type || 'expense') !== (payload.type || 'expense')) return false;
        if (payload.type === 'transfer') {
          return (
            (tx.fromAccountId || null) === (payload.fromAccountId || null) &&
            (tx.toAccountId || null) === (payload.toAccountId || null)
          );
        }
        return tx.category === payload.category && tx.accountId === payload.accountId;
      });
      if (isDuplicate && !id && installment === 1) {
        return confirmFlow('今天已有一筆一模一樣的紀錄，要重複記帳嗎？', saveActual, {
          confirmText: '仍要記帳',
          tone: 'warning'
        });
      }
      saveActual();
    },
    [ui.date, ui.filterAccount, activeAccounts, doAction, user, showToast, updateUi, confirmFlow, data.tx]
  );

  // 批次管理與備份還原
  const handleBatchDelete = useCallback(
    async (ids) => {
      const deletedSet = new Set(ids);
      const targetTxs = data.tx.filter((tx) => deletedSet.has(tx.id));
      await commitInBatches(
        ids.map((id) => ({
          type: 'update',
          ref: getDocRef('shared_ledger', id),
          data: { isDeleted: true, deletedAt: serverTimestamp() }
        }))
      );
      await syncCardLastPaidAfterLedgerChange({ deletedIds: ids });
      showToast(`已將 ${ids.length} 筆紀錄移至垃圾桶`, 'success', {
        duration: 5000,
        actionLabel: '復原',
        onAction: async () => {
          try {
            await commitInBatches(
              ids.map((id) => ({
                type: 'update',
                ref: getDocRef('shared_ledger', id),
                data: { isDeleted: false, deletedAt: null }
              }))
            );
            await syncCardLastPaidAfterLedgerChange({ restoredTxs: targetTxs });
            showToast(`已復原 ${ids.length} 筆紀錄`);
          } catch (e) {
            showToast(`復原失敗: ${e.message}`, 'error');
          }
        }
      });
    },
    [data.tx, syncCardLastPaidAfterLedgerChange, showToast]
  );

  const handleBatchUpdateCategory = useCallback(
    async (ids, category) => {
      await commitInBatches(
        ids.map((id) => ({
          type: 'update',
          ref: getDocRef('shared_ledger', id),
          data: { category, updatedAt: serverTimestamp() }
        }))
      );
      showToast(`已更新 ${ids.length} 筆分類為「${category}」`);
    },
    [showToast]
  );

  const handleBatchAddTag = useCallback(
    async (ids, tag) => {
      await commitInBatches(
        ids.map((id) => ({
          type: 'update',
          ref: getDocRef('shared_ledger', id),
          data: { tags: arrayUnion(tag), updatedAt: serverTimestamp() }
        }))
      );
      await handleAddGlobalTag(tag);
      showToast(`已為 ${ids.length} 筆紀錄加上標籤 #${tag}`);
    },
    [handleAddGlobalTag, showToast]
  );

  // 分類更名同步遷移歷史明細、週期規則、範本與分類預算
  const handleRenameCategoryData = useCallback(
    async ({ type, oldName, newName }) => {
      if (!oldName || !newName || oldName === newName) return;
      try {
        const ops = [];
        let txCount = 0;

        [...(data.tx || []), ...(data.trash || [])].forEach((tx) => {
          if (tx.type === type && tx.category === oldName) {
            ops.push({
              type: 'update',
              ref: getDocRef('shared_ledger', tx.id),
              data: { category: newName, updatedAt: serverTimestamp() }
            });
            txCount += 1;
          }
        });

        (data.recurringRules || []).forEach((rule) => {
          if (rule.txData?.type === type && rule.txData?.category === oldName) {
            ops.push({
              type: 'update',
              ref: getDocRef('recurring_rules', rule.id),
              data: { 'txData.category': newName }
            });
          }
        });

        (data.templates || []).forEach((tpl) => {
          if (tpl.txData?.type === type && tpl.txData?.category === oldName) {
            ops.push({
              type: 'update',
              ref: getDocRef('shared_templates', tpl.id),
              data: { 'txData.category': newName }
            });
          }
        });

        if (ops.length > 0) {
          await commitInBatches(ops);
        }

        let migratedBudget = false;
        if (
          type === 'expense' &&
          settings.categoryBudgets &&
          Object.prototype.hasOwnProperty.call(settings.categoryBudgets, oldName)
        ) {
          const nextBudgets = { ...settings.categoryBudgets };
          nextBudgets[newName] = nextBudgets[oldName];
          delete nextBudgets[oldName];
          await updateDoc(getDocRef('shared_settings', 'main'), {
            categoryBudgets: nextBudgets
          });
          migratedBudget = true;
        }

        showToast(
          `已同步遷移 ${txCount} 筆歷史紀錄${migratedBudget ? '與分類預算' : ''}至「${newName}」`
        );
      } catch (err) {
        showToast(`歷史資料遷移失敗：${err.message}`, 'error');
      }
    },
    [data.tx, data.trash, data.recurringRules, data.templates, settings.categoryBudgets, showToast]
  );

  const handleRestoreJSON = useCallback(
    async (backup) => {
      try {
        const ops = [];
        if (backup.settings) {
          ops.push({
            type: 'set',
            ref: getDocRef('shared_settings', 'main'),
            data: deserializeValue(backup.settings),
            options: { merge: true }
          });
        }
        if (backup.categories) {
          ops.push({
            type: 'set',
            ref: getDocRef('shared_settings', 'categories'),
            data: deserializeValue(backup.categories)
          });
        }
        if (Array.isArray(backup.tags)) {
          ops.push({
            type: 'set',
            ref: getDocRef('shared_tags', 'main'),
            data: { tags: backup.tags },
            options: { merge: true }
          });
        }
        Object.entries(backup.collections || {}).forEach(([colName, docs]) => {
          if (!Array.isArray(docs)) return;
          docs.forEach((docItem) => {
            if (!docItem?.id) return;
            const { id, ...rest } = deserializeValue(docItem);
            ops.push({ type: 'set', ref: getDocRef(colName, id), data: rest, options: { merge: true } });
          });
        });
        await commitInBatches(ops);
        showToast(`備份還原完成！共寫入 ${ops.length} 筆資料`);
        updateUi({ modal: null });
      } catch (err) {
        showToast(`還原失敗：${err.message}`, 'error');
      }
    },
    [showToast, updateUi]
  );

  const handleImportCSV = useCallback(
    async (records) => {
      try {
        for (const rec of records) {
          await addDoc(getCol('shared_ledger'), {
            ...rec,
            createdAt: serverTimestamp(),
            createdBy: user ? user.uid : 'csv_import'
          });
        }
        showToast(`成功匯入 ${records.length} 筆 CSV 交易紀錄！`);
        updateUi({ modal: null });
      } catch (err) {
        showToast(`CSV 匯入失敗：${err.message}`, 'error');
      }
    },
    [user, showToast, updateUi]
  );

  // 外幣儲備管理（多次分批換匯 / 本身自有 / 連動台幣扣款 / 即時匯率更新）
  const handleSaveFxReserve = useCallback(
    async (code, payload, { isNew = false, successMsg } = {}) => {
      const cleanCode = String(code || '').trim().toUpperCase();
      if (!cleanCode) return false;
      const sanitized = { ...payload, code: cleanCode };
      Object.keys(sanitized).forEach((k) => {
        if (sanitized[k] === undefined) delete sanitized[k];
      });
      try {
        await setDoc(
          getDocRef('shared_fx_reserves', cleanCode),
          {
            ...sanitized,
            ...(isNew ? { createdAt: serverTimestamp() } : {}),
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
        hapticSuccess();
        if (successMsg) showToast(successMsg);
        return true;
      } catch (err) {
        showToast(`外幣儲備儲存失敗：${err.message}`, 'error');
        return false;
      }
    },
    [showToast]
  );

  const handleLogFxExchangeTwd = useCallback(
    async ({ accountId, twdAmt, code, foreignAmt, rate, date, note }) => {
      const roundedTwd = Math.round(Number(twdAmt) || 0);
      if (!accountId || roundedTwd <= 0) return false;
      try {
        const dStr = date || getLocalYYYYMMDD(new Date());
        const acc = activeAccounts.find((a) => a.id === accountId);
        const noteParts = [`外幣換匯 (${code} ${Number(foreignAmt).toLocaleString()} @ ${rate})`];
        if ((note || '').trim()) noteParts.push(note.trim());

        await addDoc(getCol('shared_ledger'), {
          type: 'transfer',
          category: '',
          accountId: null,
          fromAccountId: accountId,
          toAccountId: null,
          amount: roundedTwd,
          note: noteParts.join(' · '),
          date: dStr,
          month: dStr.substring(0, 7),
          recordTime: getLocalHHmm(new Date()),
          payer: acc?.type || 'joint',
          split: 'none',
          tags: ['外幣換匯'],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user ? user.uid : 'unknown'
        });
        return true;
      } catch (err) {
        showToast(`台幣扣款紀錄建立失敗：${err.message}`, 'error');
        return false;
      }
    },
    [activeAccounts, user, showToast]
  );

  const handleDeleteFxReserve = useCallback(
    async (code) => {
      try {
        await deleteDoc(getDocRef('shared_fx_reserves', code));
        updateUi({ modal: null, selectedItem: null });
        showToast(`已刪除 ${code} 外幣儲備`);
      } catch (err) {
        showToast(`刪除失敗：${err.message}`, 'error');
      }
    },
    [showToast, updateUi]
  );

  // 跨幣別外幣互換（雙邊原子寫入、比例移轉台幣成本均價、目標幣別不存在時自動建立）
  const handleSwapFxReserve = useCallback(
    async ({ fromCode, toCode, fromAmt, toAmt, crossRate, date, note }) => {
      const fromClean = String(fromCode || '').trim().toUpperCase();
      const toClean = String(toCode || '').trim().toUpperCase();
      const fromNum = Number(fromAmt) || 0;
      const toNum = Number(toAmt) || 0;

      if (!/^[A-Z]{3}$/.test(fromClean) || !/^[A-Z]{3}$/.test(toClean) || fromClean === toClean) {
        showToast('請選擇兩個不同的有效三碼幣別', 'error');
        return { ok: false };
      }
      if (fromNum <= 0 || toNum <= 0) {
        showToast('轉出與換入金額必須大於 0', 'error');
        return { ok: false };
      }

      const fromReserve = (data.fxReserves || []).find(
        (r) => String(r.code || r.id || '').trim().toUpperCase() === fromClean
      );
      if (!fromReserve) {
        showToast(`找不到來源外幣儲備 (${fromClean})`, 'error');
        return { ok: false };
      }
      const fromSummary = calcFxReserveSummary(fromReserve, data.tx);
      if (fromNum > fromSummary.holding + 1e-6) {
        showToast(
          `轉出金額超過目前持有 (${fromSummary.holding.toLocaleString()} ${fromClean})`,
          'error'
        );
        return { ok: false };
      }

      const ratio = fromSummary.holding > 0 ? Math.min(1, fromNum / fromSummary.holding) : 0;
      const transferredTwdCost =
        fromSummary.costTwd > 0 ? Math.round(fromSummary.costTwd * ratio) : 0;
      const impliedToTwdRate =
        transferredTwdCost > 0 && toNum > 0 ? Number((transferredTwdCost / toNum).toFixed(4)) : 0;
      const effectiveCrossRate = Number(
        (Number(crossRate) > 0 ? Number(crossRate) : toNum / fromNum).toFixed(4)
      );

      const swapGroupId = `swap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const nowMs = Date.now();
      const dStr = date || getLocalYYYYMMDD(new Date());
      const cleanNote = (note || '').trim();
      const swapMeta = {
        fromCode: fromClean,
        fromAmt: Number(fromNum.toFixed(2)),
        toCode: toClean,
        toAmt: Number(toNum.toFixed(2)),
        crossRate: effectiveCrossRate
      };

      const outRecord = {
        id: `${swapGroupId}_out`,
        kind: 'swap_out',
        swapGroupId,
        foreignAmt: swapMeta.fromAmt,
        rate: fromSummary.avgRate || 0,
        twdAmt: transferredTwdCost,
        swapMeta,
        date: dStr,
        note: cleanNote,
        createdAt: nowMs
      };
      const inRecord = {
        id: `${swapGroupId}_in`,
        kind: 'swap_in',
        swapGroupId,
        foreignAmt: swapMeta.toAmt,
        rate: impliedToTwdRate,
        twdAmt: transferredTwdCost,
        swapMeta,
        date: dStr,
        note: cleanNote,
        createdAt: nowMs
      };

      const toReserve = (data.fxReserves || []).find(
        (r) => String(r.code || r.id || '').trim().toUpperCase() === toClean
      );

      try {
        const toMarketRate = !toReserve ? (await fetchTwdRate(toClean)) || 0 : 0;
        const fromNextRecords = [...(Array.isArray(fromReserve.records) ? fromReserve.records : []), outRecord];
        const toNextRecords = [...(Array.isArray(toReserve?.records) ? toReserve.records : []), inRecord];

        await commitInBatches([
          {
            type: 'set',
            ref: getDocRef('shared_fx_reserves', fromClean),
            data: {
              code: fromClean,
              records: fromNextRecords,
              updatedAt: serverTimestamp()
            },
            options: { merge: true }
          },
          {
            type: 'set',
            ref: getDocRef('shared_fx_reserves', toClean),
            data: {
              code: toClean,
              records: toNextRecords,
              ...(!toReserve
                ? {
                    marketRate: toMarketRate,
                    marketRateUpdatedAt: toMarketRate > 0 ? dStr : '',
                    createdAt: serverTimestamp()
                  }
                : {}),
              updatedAt: serverTimestamp()
            },
            options: { merge: true }
          }
        ]);

        hapticSuccess();
        showToast(
          `⇄ 已互換 ${swapMeta.fromAmt.toLocaleString()} ${fromClean} → ${swapMeta.toAmt.toLocaleString()} ${toClean}`
        );
        return { ok: true, toCode: toClean };
      } catch (err) {
        showToast(`外幣互換失敗：${err.message}`, 'error');
        return { ok: false };
      }
    },
    [data.fxReserves, data.tx, showToast]
  );

  // 同步刪除雙邊外幣互換紀錄並恢復兩側餘額
  const handleDeleteFxSwapGroup = useCallback(
    async (swapGroupId) => {
      if (!swapGroupId) return;
      const ops = [];
      (data.fxReserves || []).forEach((r) => {
        const code = String(r.code || r.id || '').trim().toUpperCase();
        const prev = Array.isArray(r.records) ? r.records : [];
        const next = prev.filter((item) => item?.swapGroupId !== swapGroupId);
        if (next.length !== prev.length && code) {
          ops.push({
            type: 'set',
            ref: getDocRef('shared_fx_reserves', code),
            data: { records: next, updatedAt: serverTimestamp() },
            options: { merge: true }
          });
        }
      });
      if (ops.length === 0) return;
      try {
        await commitInBatches(ops);
        hapticSuccess();
        showToast('已同步刪除雙邊外幣互換紀錄並恢復餘額');
      } catch (err) {
        showToast(`刪除互換紀錄失敗：${err.message}`, 'error');
      }
    },
    [data.fxReserves, showToast]
  );

  const handleRefreshFxReserveRates = useCallback(async () => {
    const list = data.fxReserves || [];
    if (list.length === 0 || isRefreshingFxRates) return;
    setIsRefreshingFxRates(true);
    try {
      const todayStr = getLocalYYYYMMDD(new Date());
      const valid = await fetchTwdRatesBatch(
        list.map((r) => r.code || r.id).filter(Boolean),
        { forceRefresh: true }
      );
      if (valid.length === 0) {
        showToast('取得即時匯率失敗，請檢查網路連線', 'error');
        return;
      }
      await commitInBatches(
        valid.map((item) => ({
          type: 'set',
          ref: getDocRef('shared_fx_reserves', item.code),
          data: {
            marketRate: item.rate,
            marketRateUpdatedAt: todayStr,
            updatedAt: serverTimestamp()
          },
          options: { merge: true }
        }))
      );
      hapticSuccess();
      showToast(`已更新 ${valid.length} 種外幣即時匯率`);
    } catch (err) {
      showToast(`更新匯率失敗：${err.message}`, 'error');
    } finally {
      setIsRefreshingFxRates(false);
    }
  }, [data.fxReserves, isRefreshingFxRates, setIsRefreshingFxRates, showToast]);

  const handleEndTravelMode = useCallback(() => {
    confirmFlow(
      '確定結束旅行模式並回到日常帳本嗎？\n（外幣儲備剩餘金額已自動結算並保留）',
      async () => {
        try {
          await setDoc(getDocRef('shared_settings', 'main'), { travelMode: false }, { merge: true });
          showToast('已結束旅行模式，外幣儲備餘額已保留');
        } catch (err) {
          showToast(`操作失敗：${err.message}`, 'error');
        }
      },
      { confirmText: '結束旅程', tone: 'primary' }
    );
  }, [confirmFlow, showToast]);

  const handleSettleCreditCard = useCallback(
    async ({ card, mode, fromAccountId, amount, date, note, statementKey }) => {
      try {
        const dStr = date || getLocalYYYYMMDD(new Date());
        await addDoc(getCol('shared_ledger'), {
          type: 'transfer',
          category: '',
          accountId: null,
          fromAccountId: mode === 'account' ? fromAccountId : null,
          toAccountId: card.id,
          amount: Number(amount),
          note: note || `信用卡結清 (${card.name})`,
          date: dStr,
          month: dStr.substring(0, 7),
          recordTime: getLocalHHmm(new Date()),
          payer: card.type || 'joint',
          split: 'none',
          tags: ['信用卡結清'],
          settledStatementKey: statementKey,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user ? user.uid : 'unknown'
        });
        await updateDoc(getDocRef('shared_accounts', card.id), {
          lastPaidStatement: statementKey,
          lastPaidDate: dStr,
          lastPaidAmount: Number(amount),
          updatedAt: serverTimestamp()
        });
        hapticSuccess();
        showToast(
          mode === 'account'
            ? `已轉帳結清「${card.name}」$${Number(amount).toLocaleString()}`
            : `已標記「${card.name}」外部繳款結清 $${Number(amount).toLocaleString()}`
        );
        updateUi({ modal: null, selectedItem: null });
      } catch (e) {
        showToast(`結清失敗: ${e.message}`, 'error');
      }
    },
    [user, showToast, updateUi]
  );

  // 提領現金（雙模式：轉入現金帳戶或直接領現出帳；若有手續費自動補記小額支出）
  const handleCashWithdraw = useCallback(
    async ({ fromAccountId, toAccountId, amount, fee = 0, date, note }) => {
      const roundedAmt = Math.round(Number(amount) || 0);
      const roundedFee = Math.max(0, Math.round(Number(fee) || 0));
      if (!fromAccountId || roundedAmt <= 0) return;
      try {
        const dStr = date || getLocalYYYYMMDD(new Date());
        const nowTime = getLocalHHmm(new Date());
        const fromAcc = activeAccounts.find((a) => a.id === fromAccountId);
        const toAcc = toAccountId ? activeAccounts.find((a) => a.id === toAccountId) : null;

        await addDoc(getCol('shared_ledger'), {
          type: 'transfer',
          category: '',
          accountId: null,
          fromAccountId,
          toAccountId: toAcc ? toAcc.id : null,
          amount: roundedAmt,
          note: (note || '').trim() || 'ATM 提領現金',
          date: dStr,
          month: dStr.substring(0, 7),
          recordTime: nowTime,
          payer: fromAcc?.type || 'joint',
          split: 'none',
          tags: ['提領現金'],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: user ? user.uid : 'unknown'
        });

        if (roundedFee > 0) {
          await addDoc(getCol('shared_ledger'), {
            type: 'expense',
            category: '其他',
            accountId: fromAccountId,
            amount: roundedFee,
            note: `ATM 跨行提款手續費 (${fromAcc?.name || ''})`.trim(),
            date: dStr,
            month: dStr.substring(0, 7),
            recordTime: nowTime,
            payer: fromAcc?.type || 'joint',
            split: 'none',
            tags: ['提領現金'],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            createdBy: user ? user.uid : 'unknown'
          });
        }

        hapticSuccess();
        showToast(
          toAcc
            ? `💵 已從「${fromAcc?.name || '銀行'}」提領 $${roundedAmt.toLocaleString()} 至「${toAcc.name}」`
            : `💵 已從「${fromAcc?.name || '銀行'}」提領現金 $${roundedAmt.toLocaleString()}`
        );
        updateUi({ modal: null, selectedItem: null });
      } catch (err) {
        showToast(`提領失敗：${err.message}`, 'error');
      }
    },
    [activeAccounts, user, showToast, updateUi]
  );

  return {
    handleAddGlobalTag,
    handleDeleteGlobalTag,
    handleOneClickTransfer,
    handleOneClickPay,
    handleOneClickSaving,
    handleSettleNow,
    handleOpenTx,
    handleShoppingToTx,
    handleBatchAiSave,
    handleSoftDeleteTx,
    handleRestoreTrashTx,
    handleBatchRestoreTrash,
    handleBatchHardDeleteTrash,
    handleDuplicateTx,
    handleTxSave,
    handleBatchDelete,
    handleBatchUpdateCategory,
    handleBatchAddTag,
    handleRenameCategoryData,
    handleRestoreJSON,
    handleImportCSV,
    handleSaveFxReserve,
    handleLogFxExchangeTwd,
    handleDeleteFxReserve,
    handleSwapFxReserve,
    handleDeleteFxSwapGroup,
    handleRefreshFxReserveRates,
    handleEndTravelMode,
    handleSettleCreditCard,
    handleCashWithdraw
  };
}
