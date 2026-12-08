'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listInstitutionOfferings, listInstitutions } from '@/lib/api/admissions';
import { Field, Input, Select } from '@/components/admissions/ui';

export type PickerValue = { institutionSlug: string; institutionName: string; offeringId: string; courseSlug: string };

/**
 * Choose an institution (searchable) and then one of its courses.
 * `requireCourse=false` lets the page work with just an institution.
 */
export function InstitutionCoursePicker({ value, onChange, requireCourse = true }: { value: PickerValue | null; onChange: (value: PickerValue | null) => void; requireCourse?: boolean }) {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(timer);
  }, [q]);

  const institutions = useQuery({
    queryKey: ['adm', 'institutions', 'picker', debounced],
    queryFn: () => listInstitutions({ q: debounced, pageSize: 50, sort: 'name' }),
  });
  const offerings = useQuery({
    queryKey: ['adm', 'institution-offerings', value?.institutionSlug],
    queryFn: () => listInstitutionOfferings(value!.institutionSlug),
    enabled: Boolean(value?.institutionSlug),
  });

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Institution" htmlFor="pick-institution">
        <Input type="search" aria-label="Search institutions" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Type to search" className="mb-2" />
        <Select
          id="pick-institution"
          value={value?.institutionSlug ?? ''}
          onChange={(event) => {
            const institution = institutions.data?.items.find((item) => item.slug === event.target.value);
            onChange(institution ? { institutionSlug: institution.slug, institutionName: institution.name, offeringId: '', courseSlug: '' } : null);
          }}
        >
          <option value="">{institutions.isLoading ? 'Loading…' : 'Choose an institution'}</option>
          {value && !institutions.data?.items.some((item) => item.slug === value.institutionSlug) && <option value={value.institutionSlug}>{value.institutionName}</option>}
          {institutions.data?.items.map((institution) => (
            <option key={institution.id} value={institution.slug}>
              {institution.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={requireCourse ? 'Course' : 'Course (optional)'} htmlFor="pick-course">
        <Select
          id="pick-course"
          className="sm:mt-14"
          disabled={!value?.institutionSlug || offerings.isLoading}
          value={value?.offeringId ?? ''}
          onChange={(event) => {
            const offering = offerings.data?.find((item) => item.id === event.target.value);
            if (value) onChange({ ...value, offeringId: offering?.id ?? '', courseSlug: offering?.course.slug ?? '' });
          }}
        >
          <option value="">{!value?.institutionSlug ? 'Choose an institution first' : offerings.isLoading ? 'Loading…' : requireCourse ? 'Choose a course' : 'All courses'}</option>
          {offerings.data?.map((offering) => (
            <option key={offering.id} value={offering.id}>
              {offering.course.name}
              {offering.hasRequirements ? '' : ' (no requirements yet)'}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}
