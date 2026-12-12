import { useCallback, useEffect, useState } from 'react';
import Button from '../components/common/Button';
import ErrorMessage from '../components/common/ErrorMessage';
import Loader from '../components/common/Loader';
import ReadingForm from '../components/readings/ReadingForm';
import ReadingList from '../components/readings/ReadingList';
import { getApiErrorMessage } from '../services/api';
import {
  createReading,
  deleteReading,
  fetchReadingById,
  fetchReadings,
  updateReading,
} from '../services/reading.service';
import { getTodayDateString } from '../utils/date';

const PAGE_SIZE = 20;

export default function Readings() {
  const today = getTodayDateString();

  const [filterDate, setFilterDate] = useState('');
  const [page, setPage] = useState(1);
  const [readings, setReadings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [editingReading, setEditingReading] = useState(null);
  const [pageError, setPageError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadReadings = useCallback(async () => {
    setLoading(true);
    setPageError('');
    try {
      const params = {
        page,
        limit: PAGE_SIZE,
        ...(filterDate ? { date: filterDate } : {}),
      };
      const data = await fetchReadings(params);
      setReadings(data.readings);
      setPagination(data.pagination);
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Failed to load readings'));
    } finally {
      setLoading(false);
    }
  }, [filterDate, page]);

  useEffect(() => {
    loadReadings();
  }, [loadReadings]);

  function handleFilterDateChange(nextDate) {
    setFilterDate(nextDate);
    setPage(1);
  }

  async function handleFormSubmit(payload) {
    setFormError('');
    setSuccessMessage('');
    setSubmitting(true);

    try {
      if (editingReading) {
        await updateReading(editingReading.id, payload);
        setSuccessMessage('Reading updated successfully.');
        setEditingReading(null);
        await loadReadings();
      } else {
        await createReading(payload);
        setSuccessMessage('Reading added successfully.');
        if (page !== 1) {
          setPage(1);
        } else {
          await loadReadings();
        }
      }
      return true;
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Failed to save reading'));
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEdit(reading) {
    setFormError('');
    setPageError('');
    setSuccessMessage('');
    try {
      const latest = await fetchReadingById(reading.id);
      setEditingReading(latest);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Failed to load reading details'));
    }
  }

  async function handleDelete(id) {
    setPageError('');
    setSuccessMessage('');
    setDeletingId(id);

    try {
      await deleteReading(id);
      if (editingReading?.id === id) {
        setEditingReading(null);
      }
      setSuccessMessage('Reading deleted successfully.');
      if (readings.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await loadReadings();
      }
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Failed to delete reading'));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl bg-white p-4 sm:p-6 shadow-sm ring-1 ring-slate-900/5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-teal-700 ring-1 ring-teal-600/15">
            Daily Log
          </span>
          <h1 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Reading Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Record, update, or filter your daily glucose readings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <label
            htmlFor="readings-filter-date"
            className="text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            Filter:
          </label>
          <input
            id="readings-filter-date"
            type="date"
            max={today}
            value={filterDate}
            onChange={(e) => handleFilterDateChange(e.target.value)}
            className="flex-1 sm:flex-initial rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-900 transition-colors focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-3 focus:ring-teal-600/15"
          />
          {filterDate && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleFilterDateChange('')}
            >
              Show All
            </Button>
          )}
        </div>
      </div>

      <ErrorMessage message={successMessage} variant="success" />
      <ErrorMessage message={pageError} />

      <ReadingForm
        initialData={editingReading}
        defaultDate={filterDate || today}
        onSubmit={handleFormSubmit}
        onCancel={() => {
          setEditingReading(null);
          setFormError('');
        }}
        submitting={submitting}
        apiError={formError}
      />

      {loading ? (
        <Loader text="Loading readings..." />
      ) : (
        <ReadingList
          readings={readings}
          pagination={pagination}
          onPageChange={setPage}
          loading={loading}
          onEdit={handleEdit}
          onDelete={handleDelete}
          deletingId={deletingId}
        />
      )}
    </div>
  );
}
