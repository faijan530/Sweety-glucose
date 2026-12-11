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

export default function Readings() {
  const today = getTodayDateString();

  const [filterDate, setFilterDate] = useState('');
  const [readings, setReadings] = useState([]);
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
      const params = filterDate ? { date: filterDate } : {};
      const data = await fetchReadings(params);
      setReadings(data);
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Failed to load readings'));
    } finally {
      setLoading(false);
    }
  }, [filterDate]);

  useEffect(() => {
    loadReadings();
  }, [loadReadings]);

  async function handleFormSubmit(payload) {
    setFormError('');
    setSuccessMessage('');
    setSubmitting(true);

    try {
      if (editingReading) {
        await updateReading(editingReading.id, payload);
        setSuccessMessage('Reading updated successfully.');
        setEditingReading(null);
      } else {
        await createReading(payload);
        setSuccessMessage('Reading added successfully.');
      }
      await loadReadings();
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
      await loadReadings();
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Failed to delete reading'));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Reading Management
          </h1>
          <p className="text-sm text-slate-600">
            Record up to four daily glucose readings (40–600 mg/dL).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="readings-filter-date" className="text-sm text-slate-600">
            Filter date:
          </label>
          <input
            id="readings-filter-date"
            type="date"
            max={today}
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
          />
          {filterDate && (
            <Button variant="secondary" onClick={() => setFilterDate('')}>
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
          onEdit={handleEdit}
          onDelete={handleDelete}
          deletingId={deletingId}
        />
      )}
    </div>
  );
}
