import React, { useState, useEffect, useMemo } from 'react';
import Taro from '@tarojs/taro';
import { View, Text, Input, Image } from '@tarojs/components'; 
import './index.scss';

// [修改] 引入本地 JSON 数据源
// 注意：请根据你 index.jsx 实际的层级调整相对路径，假设是在 src/pages/index/ 目录下
import weaponsData from '../../data/weapons_data.json';

export default function Index() {
  const [allWeapons, setAllWeapons] = useState([]); 
  const [updateTime, setUpdateTime] = useState(''); 
  const [selectedTags, setSelectedTags] = useState([]); 
  const [selectedRarities, setSelectedRarities] = useState([]); 
  const [searchTerm, setSearchTerm] = useState(''); 
  const [result, setResult] = useState([]); 
  const [loading, setLoading] = useState(true);

  // --- 0. 读取本地数据 ---
  useEffect(() => {
    Taro.showLoading({ title: '加载数据...' });
    
    try {
      let items = [];
      let time = '';

      // 兼容旧结构(数组)和新结构(对象)
      if (Array.isArray(weaponsData)) {
        items = weaponsData;
      } else if (weaponsData.items) {
        items = weaponsData.items;
        time = weaponsData.updateTime || '';
      }

      setAllWeapons(items);
      setUpdateTime(time); 
      setResult(items);
    } catch (err) {
      console.error('解析本地数据失败:', err);
      Taro.showToast({ title: '数据加载异常', icon: 'none' });
    } finally {
      Taro.hideLoading();
      setLoading(false);
    }
  }, []);

  // --- 1. 预处理词条分组 ---
  const tagGroups = useMemo(() => {
    if (allWeapons.length === 0) return [];

    const group0 = new Set(); 
    const group1 = new Set(); 
    const group2 = new Set(); 

    allWeapons.forEach(w => {
      const t = w.tags;
      if (!t || t.length === 0) return;
      if (t[0]) group0.add(t[0]);
      if (t.length === 3) {
        if (t[1]) group1.add(t[1]);
        if (t[2]) group2.add(t[2]);
      } else if (t.length === 2) {
        if (t[1]) group2.add(t[1]);
      }
    });

    const sortFn = (a, b) => a.length - b.length;
    return [
      { title: '基础属性 (位0)', data: Array.from(group0).sort(sortFn) },
      { title: '进阶属性 (位1)', data: Array.from(group1).sort(sortFn) },
      { title: '核心特性 (位2)', data: Array.from(group2).sort(sortFn) },
    ];
  }, [allWeapons]);

  // --- 2. 核心筛选逻辑 ---
  useEffect(() => {
    if (allWeapons.length === 0) return;

    let filtered = allWeapons.filter(weapon => {
      const isRarityMatch = selectedRarities.length === 0 || selectedRarities.includes(weapon.rarity);
      const isTagMatch = selectedTags.length === 0 || selectedTags.some(tag => weapon.tags.includes(tag));
      const isNameMatch = searchTerm === '' || weapon.name.includes(searchTerm);
      return isRarityMatch && isTagMatch && isNameMatch;
    });

    if (selectedTags.length > 0) {
      filtered.sort((a, b) => {
        const matchCountA = a.tags.filter(t => selectedTags.includes(t)).length;
        const matchCountB = b.tags.filter(t => selectedTags.includes(t)).length;
        if (matchCountA !== matchCountB) return matchCountB - matchCountA; 
        return b.rarity - a.rarity; 
      });
    } else {
      filtered.sort((a, b) => b.rarity - a.rarity);
    }

    setResult(filtered);
  }, [selectedTags, selectedRarities, searchTerm, allWeapons]);

  // --- 交互 ---
  const toggleTag = (tag) => {
    if (selectedTags.includes(tag)) setSelectedTags(selectedTags.filter(t => t !== tag));
    else setSelectedTags([...selectedTags, tag]);
  };
  const toggleRarity = (r) => {
    if (selectedRarities.includes(r)) setSelectedRarities(selectedRarities.filter(item => item !== r));
    else setSelectedRarities([...selectedRarities, r]);
  };
  const clearAll = () => {
    setSelectedTags([]); setSelectedRarities([]); setSearchTerm(''); 
  };

  return (
    <View className='container'>
      <View className='sticky-header'>
        <View className='header-row'>
          <View>
            <Text className='header-title'>武器筛选</Text>
            {updateTime && <Text className='update-time'>数据更新: {updateTime}</Text>}
          </View>
          <View className='reset-btn' onClick={clearAll}>重置</View>
        </View>
        <View className='search-box'>
          <Input className='search-input' value={searchTerm} placeholder='输入武器名称搜索...' onInput={(e) => setSearchTerm(e.detail.value)} />
          {searchTerm !== '' && <View className='search-clear' onClick={() => setSearchTerm('')}>×</View>}
        </View>
      </View>

      <View className='content-body'>
        {loading ? (
          <View className='empty-tip'>正在加载数据...</View>
        ) : (
          <>
            {allWeapons.length > 0 && (
              <>
                <View className='section-title'>星级筛选</View>
                <View className='rarity-group'>
                  {[3, 4, 5, 6].map(r => (
                    <View key={r} className={`rarity-btn r-${r} ${selectedRarities.includes(r) ? 'active' : ''}`} onClick={() => toggleRarity(r)}>
                      {r} ★
                    </View>
                  ))}
                </View>

                {tagGroups.map((group, index) => (
                  <View key={index} className='tag-section'>
                    <View className='section-subtitle'>{group.title}</View>
                    <View className='tags-row'>
                      {group.data.map(tag => (
                        <View key={tag} className={`tag-btn ${selectedTags.includes(tag) ? 'active' : ''}`} onClick={() => toggleTag(tag)}>
                          {tag}
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </>
            )}

            <View className='result-header'>匹配结果 ({result.length})</View>
            
            <View className='result-list'>
              {result.map((weapon, index) => (
                <View key={index} className={`weapon-card rank-${weapon.rarity}`}>
                  <View className='card-left'>
                    {weapon.image ? (
                      <Image className='weapon-img' src={weapon.image} mode='aspectFit' lazyLoad />
                    ) : (
                      <View className='img-placeholder'>无图</View>
                    )}
                  </View>
                  <View className='card-right'>
                    <View className='card-top'>
                      <Text className='weapon-name'>{weapon.name}</Text>
                      <Text className='weapon-rarity'>{'★'.repeat(weapon.rarity)}</Text>
                    </View>
                    <View className='card-tags'>
                      {weapon.tags.map(t => (
                        <Text key={t} className={`mini-tag ${selectedTags.includes(t) ? 'highlight' : ''}`}>
                          {t}
                        </Text>
                      ))}
                    </View>
                  </View>
                </View>
              ))}
              {result.length === 0 && !loading && <View className='empty-tip'>未找到相关武器</View>}
            </View>
          </>
        )}

        <View className='footer-info'>
          <Text className='footer-text'>开源项目，仅供交流学习</Text>
        </View>
      </View>
    </View>
  );
}