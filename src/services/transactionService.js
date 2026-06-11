import { supabase } from '../supabase.js';

export async function fetchTransactions() {
  try {
    const { data, error } = await supabase
      .from('transactions')
      .select('id, date, type, category, amount, note, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return data;
  } catch (error) {
    console.error(error);
    throw error;
  }
}

export async function createTransaction(transactionData) {
  try {
    const { data, error } = await supabase
      .from('transactions')
      .insert(transactionData);

    if (error) {
      throw error;
    }

    return data;
  } catch (error) {
    console.error(error);
    throw error;
  }
}

export async function updateTransaction(transactionId, transactionData) {
  try {
    const { data, error } = await supabase
      .from('transactions')
      .update(transactionData)
      .eq('id', transactionId)
      .select('id, date, type, category, amount, note, created_at')
      .single();

    if (error) {
      throw error;
    }

    return data;
  } catch (error) {
    console.error(error);
    throw error;
  }
}

export async function deleteTransaction(transactionId) {
  try {
    const { data, error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', transactionId)
      .select('id')
      .single();

    if (error) {
      throw error;
    }

    return data;
  } catch (error) {
    console.error(error);
    throw error;
  }
}
