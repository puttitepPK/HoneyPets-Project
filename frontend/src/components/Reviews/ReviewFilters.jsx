import React from 'react';
import './ReviewFilters.css';

function ReviewFilters({ sort, filter, onSortChange, onFilterChange }) {
  return (
    <div className="review-filters">
      <div className="filter-group">
        <label htmlFor="sort-select">เรียงลำดับ:</label>
        <select 
          id="sort-select"
          className="filter-select"
          value={sort}
          onChange={(e) => onSortChange(e.target.value)}
        >
          <option value="newest">ใหม่สุด</option>
          <option value="rating-high">ดาวสูงสุด</option>
          <option value="rating-low">ดาวต่ำสุด</option>
          <option value="helpful">มีประโยชน์สุด</option> 
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-select">ตัวกรอง:</label>
        <select 
          id="filter-select"
          className="filter-select"
          value={filter}
          onChange={(e) => onFilterChange(e.target.value)}
        >
          <option value="all">ทั้งหมด</option>
          <option value="5">5⭐</option>
          <option value="4">4⭐</option>
          <option value="3">3⭐</option>
          <option value="2">2⭐</option>
          <option value="1">1⭐</option>
        </select>
      </div>
    </div>
  );
}

export default ReviewFilters;
